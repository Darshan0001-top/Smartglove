/**
 * One-time script: Update admin password in MongoDB
 * Run: node update-admin-password.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI || MONGODB_URI.includes('replace_me')) {
  console.error('❌ MONGODB_URI not configured in .env');
  process.exit(1);
}

async function updateAdminPassword() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const User = require('./models/User');
    const admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      console.log('⚠️  No admin user found in MongoDB.');
      process.exit(0);
    }

    const salt = await bcrypt.genSalt(10);
    admin.password = await bcrypt.hash('577201', salt);
    // Bypass the pre-save hook that would double-hash
    await User.updateOne({ _id: admin._id }, { password: admin.password });

    console.log(`✅ Admin password updated for: ${admin.email}`);
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

updateAdminPassword();
