const { parentPort, workerData } = require('node:worker_threads');
const mongoose = require('mongoose');
const config = require('../config');
const httpError = require('../lib/httpError');
const { Agent, User, Account, Lob, Carrier, Policy } = require('../models');
const { readRows } = require('../lib/sheetReader');
const { mapRow } = require('../lib/rowMapper');

const MAX_REPORTED_ERRORS = 25;

const userKey = (u) => [u.firstName, u.email || '', u.dob ? new Date(u.dob).getTime() : ''].join('|');
const accountKey = (userId, name) => `${userId}|${name}`;

// name -> _id for the small lookup collections, kept for the whole import
const cache = { agents: new Map(), carriers: new Map(), lobs: new Map() };

const summary = {
  rows: 0,
  skipped: 0,
  policies: { inserted: 0, updated: 0 },
  created: { agents: 0, users: 0, accounts: 0, lobs: 0, carriers: 0 },
  errors: [],
};

async function upsertLookup(Model, field, names, known) {
  const fresh = [...new Set(names)].filter((name) => name && !known.has(name));
  if (!fresh.length) return 0;

  const result = await Model.bulkWrite(
    fresh.map((name) => ({
      updateOne: { filter: { [field]: name }, update: { $setOnInsert: { [field]: name } }, upsert: true },
    })),
    { ordered: false }
  );
  const docs = await Model.find({ [field]: { $in: fresh } }).select(field).lean();
  for (const doc of docs) known.set(doc[field], doc._id);
  return result.upsertedCount;
}

async function upsertUsers(records) {
  const unique = new Map(records.map((r) => [userKey(r.user), r.user]));

  const result = await User.bulkWrite(
    [...unique.values()].map(({ firstName, email, dob, ...profile }) => ({
      updateOne: { filter: { firstName, email, dob }, update: { $set: profile }, upsert: true },
    })),
    { ordered: false }
  );
  summary.created.users += result.upsertedCount;

  const names = [...new Set(records.map((r) => r.user.firstName))];
  const docs = await User.find({ firstName: { $in: names } }).select('firstName email dob').lean();
  return new Map(docs.map((doc) => [userKey(doc), doc._id]));
}

async function upsertAccounts(records, userIds) {
  const unique = new Map();
  for (const r of records) {
    if (!r.account) continue;
    const user = userIds.get(userKey(r.user));
    unique.set(accountKey(user, r.account.accountName), { ...r.account, user });
  }
  if (!unique.size) return new Map();

  const result = await Account.bulkWrite(
    [...unique.values()].map(({ user, accountName, accountType }) => ({
      updateOne: { filter: { user, accountName }, update: { $set: { accountType } }, upsert: true },
    })),
    { ordered: false }
  );
  summary.created.accounts += result.upsertedCount;

  const owners = [...new Set([...unique.values()].map((a) => a.user))];
  const docs = await Account.find({ user: { $in: owners } }).select('user accountName').lean();
  return new Map(docs.map((doc) => [accountKey(doc.user, doc.accountName), doc._id]));
}

async function importBatch(records) {
  const [agents, carriers, lobs] = await Promise.all([
    upsertLookup(Agent, 'name', records.map((r) => r.agent), cache.agents),
    upsertLookup(Carrier, 'companyName', records.map((r) => r.carrier), cache.carriers),
    upsertLookup(Lob, 'categoryName', records.map((r) => r.lob), cache.lobs),
  ]);
  summary.created.agents += agents;
  summary.created.carriers += carriers;
  summary.created.lobs += lobs;

  const userIds = await upsertUsers(records);
  const accountIds = await upsertAccounts(records, userIds);

  // keyed by policy number so a number repeated in the sheet is written once
  const policies = new Map();
  for (const r of records) {
    const user = userIds.get(userKey(r.user));
    policies.set(r.policy.policyNumber, {
      ...r.policy,
      user,
      agent: cache.agents.get(r.agent) || null,
      carrier: cache.carriers.get(r.carrier) || null,
      policyCategory: cache.lobs.get(r.lob) || null,
      account: (r.account && accountIds.get(accountKey(user, r.account.accountName))) || null,
    });
  }

  const result = await Policy.bulkWrite(
    [...policies.values()].map(({ policyNumber, ...fields }) => ({
      updateOne: { filter: { policyNumber }, update: { $set: fields }, upsert: true },
    })),
    { ordered: false }
  );
  summary.policies.inserted += result.upsertedCount;
  summary.policies.updated += result.matchedCount;
}

async function run() {
  const { filePath, ext } = workerData;

  // indexes are built by the main process at boot
  await mongoose.connect(config.mongoUri, { maxPoolSize: 5, autoIndex: false, autoCreate: false });
  try {
    let batch = [];
    for await (const { line, row } of readRows(filePath, ext)) {
      summary.rows++;
      try {
        batch.push(mapRow(row));
      } catch (err) {
        summary.skipped++;
        if (summary.errors.length < MAX_REPORTED_ERRORS) summary.errors.push({ line, reason: err.message });
        continue;
      }
      if (batch.length >= config.upload.batchSize) {
        await importBatch(batch);
        batch = [];
      }
    }
    if (batch.length) await importBatch(batch);
    if (!summary.rows) throw httpError(400, 'The file has no data rows');
  } finally {
    await mongoose.disconnect();
  }
  return summary;
}

run().then(
  (result) => parentPort.postMessage({ summary: result }),
  (err) => parentPort.postMessage({ error: { message: err.message, status: err.status } })
);
