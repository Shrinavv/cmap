// NEW: node scripts/makeAdmin.js you@example.com
// Replaces the old "register admin@cmp.com and you are admin" shortcut.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User.js');

(async () => {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    console.error('Usage: node scripts/makeAdmin.js user@example.com');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate({ email }, { role: 'admin' }, { new: true });
  console.log(user ? `${user.email} is now an admin` : 'No user with that email. Register first.');
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
