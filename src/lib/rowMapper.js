const { DateTime } = require('luxon');

const REQUIRED_COLUMNS = ['policy_number', 'firstname'];
const DATE_FORMATS = ['yyyy-MM-dd', 'M/d/yyyy', 'M/d/yy', 'yyyy/MM/dd'];
const EXCEL_EPOCH_OFFSET = 25569; // days between 1899-12-30 and 1970-01-01

// "Applicant ID" -> applicant_id, "userType" -> usertype
function normalizeHeader(header) {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function text(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

function number(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const s = text(value);
  if (s === null) return null;
  const n = Number(s.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function date(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  // a date cell that lost its formatting comes through as a serial number
  if (typeof value === 'number') return new Date(Math.round((value - EXCEL_EPOCH_OFFSET) * 86400000));

  const s = text(value);
  if (s === null) return null;
  for (const format of DATE_FORMATS) {
    const dt = DateTime.fromFormat(s, format, { zone: 'utc' });
    if (dt.isValid) return dt.toJSDate();
  }
  const iso = DateTime.fromISO(s, { zone: 'utc' });
  return iso.isValid ? iso.toJSDate() : null;
}

// Turns one sheet row (keyed by normalized header) into the pieces that go
// into each collection. Throws when the row can't be tied to a policy + user.
function mapRow(row) {
  const policyNumber = text(row.policy_number);
  const firstName = text(row.firstname);
  if (!policyNumber) throw new Error('policy_number is empty');
  if (!firstName) throw new Error('firstname is empty');

  const email = text(row.email);
  const accountName = text(row.account_name);

  return {
    agent: text(row.agent),
    carrier: text(row.company_name),
    lob: text(row.category_name),
    user: {
      firstName,
      email: email && email.toLowerCase(),
      dob: date(row.dob),
      address: text(row.address),
      city: text(row.city),
      state: text(row.state),
      zip: text(row.zip),
      phone: text(row.phone),
      gender: text(row.gender),
      userType: text(row.usertype),
    },
    account: accountName && { accountName, accountType: text(row.account_type) },
    policy: {
      policyNumber,
      policyStartDate: date(row.policy_start_date),
      policyEndDate: date(row.policy_end_date),
      policyMode: number(row.policy_mode),
      policyType: text(row.policy_type),
      premiumAmount: number(row.premium_amount),
      premiumAmountWritten: number(row.premium_amount_written),
      producer: text(row.producer),
      csr: text(row.csr),
    },
  };
}

module.exports = { REQUIRED_COLUMNS, normalizeHeader, mapRow };
