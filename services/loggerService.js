const mongoose = require('mongoose');
const ActivityLog = require('../models/ActivityLog');
const LoginHistory = require('../models/LoginHistory');
const memoryStore = require('./memoryStore');

const isDBConnected = () => mongoose.connection.readyState === 1;

// ── User-Agent Parser ──
function parseUserAgent(ua) {
  ua = ua || '';
  let browser = 'Unknown';
  let os = 'Unknown';
  let device = 'Desktop';

  // Browser detection
  if (ua.includes('Edg/') || ua.includes('Edge/')) browser = 'Edge';
  else if (ua.includes('OPR/') || ua.includes('Opera/')) browser = 'Opera';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';
  else if (ua.includes('MSIE') || ua.includes('Trident/')) browser = 'IE';

  // OS detection
  if (ua.includes('Windows NT 10')) os = 'Windows 10';
  else if (ua.includes('Windows NT 11') || (ua.includes('Windows NT 10') && ua.includes('Win64'))) os = 'Windows 11';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('CrOS')) os = 'ChromeOS';

  // Device detection
  if (ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone')) device = 'Mobile';
  else if (ua.includes('iPad') || ua.includes('Tablet')) device = 'Tablet';

  return { browser, os, device };
}

// ── IP Address Extractor ──
function getClientIP(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || '';
}

// ── Log Activity ──
async function logActivity(req, action, details = '', status = 'success', user = null) {
  try {
    const u = user || req.user || {};
    const ua = parseUserAgent(req.headers['user-agent']);
    const now = new Date();

    const logData = {
      userId: u._id ? String(u._id) : '',
      userName: u.fullName || 'Unknown',
      email: u.email || '',
      role: u.role || '',
      action,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('en-IN', { hour12: false }),
      ipAddress: getClientIP(req),
      device: ua.device,
      browser: ua.browser,
      os: ua.os,
      status,
      details: typeof details === 'object' ? JSON.stringify(details) : details,
    };

    if (isDBConnected()) {
      await ActivityLog.create(logData);
    } else {
      await memoryStore.createActivityLog(logData);
    }
  } catch (err) {
    console.error('[LoggerService] logActivity error:', err.message);
  }
}

// ── Log Login ──
async function logLogin(req, user, status = 'success', reason = '') {
  try {
    const ua = parseUserAgent(req.headers['user-agent']);
    const now = new Date();

    const loginData = {
      userId: user._id ? String(user._id) : '',
      userName: user.fullName || 'Unknown',
      email: user.email || '',
      role: user.role || '',
      loginTime: now,
      browser: ua.browser,
      os: ua.os,
      device: ua.device,
      ipAddress: getClientIP(req),
      location: 'India', // Can be enhanced with GeoIP later
      status,
      reason,
    };

    let loginRecord;
    if (isDBConnected()) {
      loginRecord = await LoginHistory.create(loginData);
    } else {
      loginRecord = await memoryStore.createLoginHistory(loginData);
    }

    // Also log to activity logs
    await logActivity(req, status === 'success' ? 'LOGIN' : 'FAILED_LOGIN',
      status === 'success' ? `Login from ${ua.browser} on ${ua.os}` : reason,
      status, user);

    return loginRecord;
  } catch (err) {
    console.error('[LoggerService] logLogin error:', err.message);
    return null;
  }
}

// ── Log Logout ──
async function logLogout(req, userId, loginHistoryId = null) {
  try {
    const user = req.user || {};

    // Update login history record with logout time
    if (loginHistoryId) {
      if (isDBConnected()) {
        const record = await LoginHistory.findById(loginHistoryId);
        if (record) {
          record.logoutTime = new Date();
          record.sessionDuration = Math.floor((record.logoutTime - record.loginTime) / 1000);
          await record.save();
        }
      } else {
        await memoryStore.updateLoginHistoryLogout(loginHistoryId);
      }
    } else {
      // Find the most recent login without logout
      if (isDBConnected()) {
        const record = await LoginHistory.findOne({
          userId: String(userId),
          logoutTime: null
        }).sort({ loginTime: -1 });
        if (record) {
          record.logoutTime = new Date();
          record.sessionDuration = Math.floor((record.logoutTime - record.loginTime) / 1000);
          await record.save();
        }
      }
    }

    await logActivity(req, 'LOGOUT', 'User logged out', 'success', user);
  } catch (err) {
    console.error('[LoggerService] logLogout error:', err.message);
  }
}

module.exports = {
  parseUserAgent,
  getClientIP,
  logActivity,
  logLogin,
  logLogout,
};
