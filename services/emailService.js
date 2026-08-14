const nodemailer = require('nodemailer');

let cachedTransporter = null;

const getTransporter = () => {
  const user = process.env.GMAIL_USER ? process.env.GMAIL_USER.trim() : null;
  const rawPass = process.env.GMAIL_APP_PASSWORD;
  const pass = rawPass ? rawPass.replace(/\s+/g, '').trim() : null;

  if (!user || !pass) {
    return null;
  }

  const isVercel = Boolean(process.env.VERCEL);

  // On Vercel (serverless), never cache the transporter — stale sockets cause delays
  if (isVercel) {
    return nodemailer.createTransport({
      service: 'gmail',
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      pool: false,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      pool: true,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }
  return cachedTransporter;
};

const verifyEmailTransporter = async () => {
  const transporter = getTransporter();
  if (!transporter) {
    console.log('⚠️ Email Transporter: GMAIL_USER or GMAIL_APP_PASSWORD missing. Mock mode active.');
    return { ready: false, reason: 'Credentials missing' };
  }
  try {
    await transporter.verify();
    console.log('✅ Email Transporter: SMTP connection verified successfully!');
    return { ready: true };
  } catch (err) {
    console.error('❌ Email Transporter Verification Failed:', err.message);
    return { ready: false, error: err.message };
  }
};

const sendEmail = async ({ to, subject, html, text }, retries = 2) => {
  const transporter = getTransporter();

  if (!transporter) {
    console.log(`\n📧 [EMAIL MOCK] To: ${to} | Subject: ${subject}\nContent: ${text || html.replace(/<[^>]*>?/gm, '')}\n`);
    return { success: true, mock: true };
  }

  let attempt = 0;
  while (attempt <= retries) {
    try {
      const fromUser = process.env.GMAIL_USER ? process.env.GMAIL_USER.trim() : 'smartglove@vtu.edu';
      const info = await transporter.sendMail({
        from: `"Smart Patient Care" <${fromUser}>`,
        to,
        subject,
        text: text || html.replace(/<[^>]*>?/gm, ''),
        html,
      });
      console.log(`📧 Email sent to ${to}: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      attempt++;
      console.error(`❌ Email send error to ${to} (Attempt ${attempt}/${retries + 1}):`, error.message);
      if (attempt <= retries) {
        await new Promise(r => setTimeout(r, 1000 * attempt));
      } else {
        return { success: false, error: error.message };
      }
    }
  }
};

const sendAlertEmail = async (recipientEmail, alertData) => {
  const isUrgent = alertData.priority === 'urgent';
  const isSentence = alertData.gesture && (alertData.gesture.startsWith('Sentence:') || alertData.gesture.includes(' '));
  const emoji = alertData.emoji || (isSentence ? '📝' : '🖐️');
  const alertTitle = alertData.label || alertData.gesture || 'Patient Alert';
  const subject = `${isUrgent ? '🚨 URGENT ALERT' : '🔔 Patient Alert'}: ${emoji} ${alertTitle} - Bed ${alertData.bed || '5'}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; padding: 24px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
      <div style="background: ${isUrgent ? '#FCEBEB' : '#EEEDFE'}; padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 20px; border: 1px solid ${isUrgent ? '#E24B4A' : '#AFA9EC'};">
        <div style="font-size: 40px; margin-bottom: 6px;">${emoji}</div>
        <h1 style="color: ${isUrgent ? '#911818' : '#3C3489'}; margin: 0; font-size: 22px; font-weight: 800;">
          ${alertTitle}
        </h1>
        <p style="margin: 6px 0 0; color: #555; font-size: 13px;">Priority: <strong style="text-transform: uppercase; color: ${isUrgent ? '#E24B4A' : '#3C3489'}">${alertData.priority || 'normal'}</strong></p>
      </div>
      
      <div style="margin-bottom: 20px; background: #F8F9FA; padding: 14px 18px; border-radius: 8px; border-left: 4px solid #6366F1;">
        <div style="font-size: 11px; color: #888; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px;">Message Details</div>
        <div style="font-size: 16px; color: #1E1B4B; font-weight: 700; margin-top: 4px;">"${alertTitle}"</div>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Patient:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">${alertData.patientName || alertData.patient || 'Ravi Kumar'}</td></tr>
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Bed / Location:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">Bed ${alertData.bed || '5'}</td></tr>
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Trigger Source:</td><td style="padding: 10px 0; font-weight: bold; color: #6366F1;">${isSentence ? '📝 Sentence Builder' : '🧤 Smart Glove Gesture'}</td></tr>
        <tr><td style="padding: 10px 0; color: #666;">Time Sent:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">${alertData.timestamp || new Date().toLocaleTimeString()}</td></tr>
      </table>
      <div style="background: #EEEDFE; padding: 12px; border-radius: 8px; font-size: 12px; color: #3C3489; text-align: center; font-weight: 600;">
        🧤 <strong>AI-Powered Smart Glove Patient Assistance System</strong> · VTU 2026
      </div>
    </div>
  `;

  return sendEmail({ to: recipientEmail, subject, html });
};

const sendResetPasswordEmail = async (recipientEmail, resetUrl) => {
  const subject = '🔒 Password Reset Request - Smart Glove System';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px;">
      <h2 style="color: #3C3489;">Reset Your Password</h2>
      <p>You requested a password reset for your Smart Glove account.</p>
      <p style="margin: 20px 0;">
        <a href="${resetUrl}" style="background: #6366F1; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
      </p>
      <p style="font-size: 12px; color: #888;">If you did not request this, please ignore this email.</p>
    </div>
  `;
  return sendEmail({ to: recipientEmail, subject, html });
};

const sendOTPEmail = async (recipientEmail, otpCode) => {
  // Do NOT log OTP in production — security risk
  const subject = `🔑 ${otpCode} is your Smart Glove Verification Code`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px;">
        <div style="font-size: 40px; margin-bottom: 8px;">🧤</div>
        <h2 style="color: #3C3489; margin: 0;">Email Verification</h2>
        <p style="color: #666; font-size: 14px; margin-top: 4px;">Smart Glove Patient Care System</p>
      </div>
      <div style="background: #EEEDFE; padding: 20px; border-radius: 10px; text-align: center; margin: 20px 0;">
        <div style="font-size: 13px; color: #534AB7; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; margin-bottom: 8px;">Your 6-Digit OTP Code</div>
        <div style="font-size: 36px; font-weight: 800; color: #3C3489; letter-spacing: 8px;">${otpCode}</div>
        <div style="font-size: 12px; color: #888; margin-top: 8px;">Valid for 10 minutes</div>
      </div>
      <p style="font-size: 12px; color: #888; text-align: center;">If you did not request this code, please ignore this email.</p>
    </div>
  `;
  return sendEmail({ to: recipientEmail, subject, html });
};

/**
 * Send a single alert email with all recipients in BCC for privacy.
 * Emails are fetched dynamically from MongoDB by role — no hardcoded addresses.
 * @param {string[]} recipientEmails - Array of email addresses (from DB query)
 * @param {Object} alertData - Alert details (gesture, priority, bed, patientName, etc.)
 * @returns {Object} { success, messageId?, mock?, error? }
 */
const sendAlertEmailBCC = async (recipientEmails, alertData) => {
  // Filter out empty/invalid emails
  const validEmails = [...new Set(recipientEmails.filter(e => e && typeof e === 'string' && e.includes('@')))];

  if (validEmails.length === 0) {
    console.log('⚠️ [BCC Email] No valid recipient emails found. Skipping.');
    return { success: true, skipped: true };
  }

  const transporter = getTransporter();
  const isUrgent = alertData.priority === 'urgent';
  const isSentence = alertData.gesture && (alertData.gesture.startsWith('Sentence:') || alertData.gesture.includes(' '));
  const emoji = alertData.emoji || (isSentence ? '📝' : '🖐️');
  const alertTitle = alertData.label || alertData.gesture || 'Patient Alert';
  const subject = `${isUrgent ? '🚨 URGENT ALERT' : '🔔 Patient Alert'}: ${emoji} ${alertTitle} - Bed ${alertData.bed || '5'}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; padding: 24px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
      <div style="background: ${isUrgent ? '#FCEBEB' : '#EEEDFE'}; padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 20px; border: 1px solid ${isUrgent ? '#E24B4A' : '#AFA9EC'};">
        <div style="font-size: 40px; margin-bottom: 6px;">${emoji}</div>
        <h1 style="color: ${isUrgent ? '#911818' : '#3C3489'}; margin: 0; font-size: 22px; font-weight: 800;">
          ${alertTitle}
        </h1>
        <p style="margin: 6px 0 0; color: #555; font-size: 13px;">Priority: <strong style="text-transform: uppercase; color: ${isUrgent ? '#E24B4A' : '#3C3489'}">${alertData.priority || 'normal'}</strong></p>
      </div>
      
      <div style="margin-bottom: 20px; background: #F8F9FA; padding: 14px 18px; border-radius: 8px; border-left: 4px solid #6366F1;">
        <div style="font-size: 11px; color: #888; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px;">Message Details</div>
        <div style="font-size: 16px; color: #1E1B4B; font-weight: 700; margin-top: 4px;">"${alertTitle}"</div>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Patient:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">${alertData.patientName || alertData.patient || 'Ravi Kumar'}</td></tr>
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Bed / Location:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">Bed ${alertData.bed || '5'}</td></tr>
        <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #666;">Trigger Source:</td><td style="padding: 10px 0; font-weight: bold; color: #6366F1;">${isSentence ? '📝 Sentence Builder' : '🧤 Smart Glove Gesture'}</td></tr>
        <tr><td style="padding: 10px 0; color: #666;">Time Sent:</td><td style="padding: 10px 0; font-weight: bold; color: #222;">${alertData.timestamp || new Date().toLocaleTimeString()}</td></tr>
      </table>
      <div style="background: #EEEDFE; padding: 12px; border-radius: 8px; font-size: 12px; color: #3C3489; text-align: center; font-weight: 600;">
        🧤 <strong>AI-Powered Smart Glove Patient Assistance System</strong> · VTU 2026
      </div>
    </div>
  `;

  const text = html.replace(/<[^>]*>?/gm, '');

  // Mock mode when Gmail credentials are not configured
  if (!transporter) {
    console.log(`\n📧 [BCC EMAIL MOCK] Recipients (${validEmails.length}): ${validEmails.join(', ')}\n   Subject: ${subject}\n`);
    return { success: true, mock: true, recipientCount: validEmails.length };
  }

  // Real send: use GMAIL_USER as "to", all recipients in BCC for privacy
  const fromUser = process.env.GMAIL_USER ? process.env.GMAIL_USER.trim() : 'smartglove@vtu.edu';
  const retries = 2;
  let attempt = 0;

  while (attempt <= retries) {
    try {
      const info = await transporter.sendMail({
        from: `"Smart Patient Care" <${fromUser}>`,
        to: fromUser,        // Send "to" self (system address)
        bcc: validEmails,    // All recipients in BCC — they can't see each other
        subject,
        text,
        html,
      });
      console.log(`📧 [BCC Email] Sent to ${validEmails.length} recipients (BCC) — ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId, recipientCount: validEmails.length };
    } catch (error) {
      attempt++;
      console.error(`❌ [BCC Email] Send error (Attempt ${attempt}/${retries + 1}):`, error.message);
      if (attempt <= retries) {
        await new Promise(r => setTimeout(r, 1000 * attempt));
      } else {
        return { success: false, error: error.message };
      }
    }
  }
};

module.exports = { sendEmail, sendAlertEmail, sendAlertEmailBCC, sendResetPasswordEmail, sendOTPEmail, verifyEmailTransporter };
