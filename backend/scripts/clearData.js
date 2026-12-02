require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  for (const name of ['cookies', 'grievances', 'users', 'consents', 'sitereports']) {
    const r = await db.collection(name).deleteMany({});
    console.log(name, 'deleted', r.deletedCount);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
