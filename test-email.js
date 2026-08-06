require('dotenv').config();
const { sendOTPEmail, verifyEmailTransporter } = require('./services/emailService');

const recipient = (process.argv[2] || process.env.GMAIL_USER || '').trim();

if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
  console.error('\n❌ ERROR: GMAIL_USER or GMAIL_APP_PASSWORD missing in .env!');
  console.log('   Please add them to your .env file:\n   GMAIL_USER=your_email@gmail.com\n   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx\n');
  process.exit(1);
}

if (!recipient) {
  console.error('\n❌ Please provide a recipient email address: node test-email.js recipient@example.com\n');
  process.exit(1);
}

async function runTest() {
  console.log('\n🔍 Testing SMTP Connection to Gmail...');
  const vResult = await verifyEmailTransporter();
  
  if (!vResult.ready) {
    console.error(`\n❌ SMTP Verification Failed: ${vResult.error || vResult.reason}`);
    console.log('💡 Note: Gmail requires an App Password (16 chars), not your normal password.');
    console.log('   Generate at: https://myaccount.google.com/apppasswords\n');
    process.exit(1);
  }

  console.log(`\n📧 Sending test OTP email to ${recipient}...`);
  const testOtp = Math.floor(100000 + Math.random() * 900000).toString();

  const res = await sendOTPEmail(recipient, testOtp);
  if (res.success && !res.mock) {
    console.log(`\n✅ REAL EMAIL SENT SUCCESSFULLY!`);
    console.log(`   Message ID: ${res.messageId}`);
    console.log(`   Check inbox at: ${recipient}\n`);
    process.exit(0);
  } else {
    console.error(`\n❌ Email Delivery Failed:`, res.error || 'Check console logs');
    process.exit(1);
  }
}

runTest().catch(err => {
  console.error('\n❌ Unexpected error:', err.message);
});
