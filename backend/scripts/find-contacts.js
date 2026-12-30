// Usage (from the backend folder):   node scripts/find-contacts.js apnews.com
// Runs the same crawler as "Find grievance contact" and prints emails, request forms and
// pages read. No database or login needed. Shows every step because DPDP_DEBUG is switched on.
process.env.DPDP_DEBUG = '1';
const { findDpdpResult } = require('../controllers/consentController.js');

const domain = String(process.argv[2] || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
if (!domain) { console.error('Give a domain, for example: node scripts/find-contacts.js apnews.com'); process.exit(1); }

findDpdpResult(domain).then((r) => {
  console.log('\n=== RESULT ===');
  console.log(JSON.stringify(r, null, 2));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
