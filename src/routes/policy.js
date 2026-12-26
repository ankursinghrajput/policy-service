const express = require('express');
const { User, Policy, Carrier, Lob } = require('../models');
const httpError = require('../lib/httpError');

const router = express.Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const round2 = (n) => Math.round(n * 100) / 100;

// GET /api/policies/search?username=Lura Lucca
router.get('/search', async (req, res) => {
  const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
  if (!username) throw httpError(400, 'Query param "username" is required');

  const users = await User.find({ firstName: new RegExp(`^${escapeRegex(username)}$`, 'i') })
    .select('_id')
    .lean();
  if (!users.length) throw httpError(404, `No user found with the name "${username}"`);

  const policies = await Policy.find({ user: { $in: users.map((u) => u._id) } })
    .sort({ policyStartDate: -1 })
    .populate('user', '-createdAt -updatedAt -__v')
    .populate('policyCategory', 'categoryName')
    .populate('carrier', 'companyName')
    .populate('agent', 'name')
    .populate('account', 'accountName accountType')
    .select('-createdAt -updatedAt -__v')
    .lean();

  res.json({ username, count: policies.length, policies });
});

// GET /api/policies/aggregate?page=1&limit=50
router.get('/aggregate', async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

  const [result] = await Policy.aggregate([
    {
      $group: {
        _id: '$user',
        policyCount: { $sum: 1 },
        totalPremium: { $sum: '$premiumAmount' },
        policies: {
          $push: {
            policyNumber: '$policyNumber',
            policyType: '$policyType',
            premiumAmount: '$premiumAmount',
            policyStartDate: '$policyStartDate',
            policyEndDate: '$policyEndDate',
            carrier: '$carrier',
            category: '$policyCategory',
          },
        },
      },
    },
    { $sort: { policyCount: -1, _id: 1 } },
    {
      $facet: {
        total: [{ $count: 'users' }],
        page: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', as: 'user' } },
          { $unwind: '$user' },
        ],
      },
    },
  ]).allowDiskUse(true);

  // carriers and LOBs are a handful of rows each, cheaper to resolve here
  // than to $lookup per policy
  const [carriers, lobs] = await Promise.all([Carrier.find().lean(), Lob.find().lean()]);
  const carrierName = new Map(carriers.map((c) => [String(c._id), c.companyName]));
  const lobName = new Map(lobs.map((l) => [String(l._id), l.categoryName]));

  const users = result.page.map(({ user, policyCount, totalPremium, policies }) => ({
    user: {
      id: user._id,
      firstName: user.firstName,
      email: user.email,
      phone: user.phone,
      state: user.state,
      userType: user.userType,
    },
    policyCount,
    totalPremium: round2(totalPremium),
    policies: policies.map((p) => ({
      ...p,
      carrier: carrierName.get(String(p.carrier)) || null,
      category: lobName.get(String(p.category)) || null,
    })),
  }));

  res.json({ page, limit, totalUsers: result.total[0]?.users || 0, users });
});

module.exports = router;
