const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeHeader, mapRow } = require('../src/lib/rowMapper');

test('normalizeHeader copes with the sheet\'s mixed header styles', () => {
  assert.equal(normalizeHeader('userType'), 'usertype');
  assert.equal(normalizeHeader(' Applicant ID '), 'applicant_id');
  assert.equal(normalizeHeader('hasActive ClientPolicy'), 'hasactive_clientpolicy');
  assert.equal(normalizeHeader(null), '');
});

test('mapRow splits a row into its collections', () => {
  const mapped = mapRow({
    agent: 'Nora Whitfield',
    usertype: 'Active Client',
    policy_number: ' PN-001 ',
    premium_amount: '1,180.83',
    company_name: 'Northfield Mutual',
    category_name: 'Commercial Auto',
    policy_start_date: '2018-11-02',
    policy_end_date: '11/2/2019',
    account_name: 'Aiden Mercer & Owner Account',
    email: 'Aiden.Mercer@Example.com',
    firstname: 'Aiden Mercer',
    zip: 27601,
    dob: new Date('1978-03-14T00:00:00Z'),
  });

  assert.equal(mapped.agent, 'Nora Whitfield');
  assert.equal(mapped.carrier, 'Northfield Mutual');
  assert.equal(mapped.lob, 'Commercial Auto');
  assert.equal(mapped.user.email, 'aiden.mercer@example.com');
  assert.equal(mapped.user.zip, '27601');
  assert.equal(mapped.user.dob.toISOString(), '1978-03-14T00:00:00.000Z');
  assert.equal(mapped.account.accountName, 'Aiden Mercer & Owner Account');
  assert.equal(mapped.policy.policyNumber, 'PN-001');
  assert.equal(mapped.policy.premiumAmount, 1180.83);
  assert.equal(mapped.policy.policyStartDate.toISOString(), '2018-11-02T00:00:00.000Z');
  assert.equal(mapped.policy.policyEndDate.toISOString(), '2019-11-02T00:00:00.000Z');
});

test('mapRow reads Excel serial dates and blanks', () => {
  const mapped = mapRow({ policy_number: 'PN-002', firstname: 'Dalia', policy_start_date: 43406, premium_amount: '' });

  assert.equal(mapped.policy.policyStartDate.toISOString(), '2018-11-02T00:00:00.000Z');
  assert.equal(mapped.policy.premiumAmount, null);
  assert.equal(mapped.user.email, null);
  assert.equal(mapped.account, null);
});

test('mapRow rejects rows it cannot key', () => {
  assert.throws(() => mapRow({ firstname: 'No Policy' }), /policy_number/);
  assert.throws(() => mapRow({ policy_number: 'PN-003', firstname: '  ' }), /firstname/);
});
