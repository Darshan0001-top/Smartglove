const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Patient = require('../models/Patient');
const { sendAlertEmailBCC } = require('./emailService');
const memoryStore = require('./memoryStore');
const processAndBroadcastAlert = async (io, alert) => {
  try {
    let targetUserIds = [];
    let targetEmails = [];
    const isConnected = mongoose.connection.readyState === 1;
    if (alert.patient && isConnected) {
      const patientDoc = await Patient.findOne({ userId: alert.patient })
        .populate('doctor guardian nurses');
      if (patientDoc) {
        if (alert.routes.includes('doctor') && patientDoc.doctor) {
          targetUserIds.push(patientDoc.doctor._id);
          if (patientDoc.doctor.email) targetEmails.push(patientDoc.doctor.email);
        }
        if (alert.routes.includes('guardian') && patientDoc.guardian) {
          targetUserIds.push(patientDoc.guardian._id);
          if (patientDoc.guardian.email) targetEmails.push(patientDoc.guardian.email);
        }
        if (alert.routes.includes('nurse') && patientDoc.nurses && patientDoc.nurses.length > 0) {
          patientDoc.nurses.forEach(n => {
            targetUserIds.push(n._id);
            if (n.email) targetEmails.push(n.email);
          });
        }
      }
    }
    if (targetUserIds.length === 0) {
      if (isConnected) {
        const staffUsers = await User.find({ role: { $in: alert.routes } });
        staffUsers.forEach(u => {
          targetUserIds.push(u._id);
          if (u.email) targetEmails.push(u.email);
        });
      } else {
        const staffUsers = memoryStore.users.filter(u => alert.routes.includes(u.role));
        staffUsers.forEach(u => {
          targetUserIds.push(u._id);
          if (u.email) targetEmails.push(u.email);
        });
      }
    }
    if (process.env.GMAIL_USER) {
      targetEmails.push(process.env.GMAIL_USER);
    }
    targetEmails = [...new Set(targetEmails.filter(e => e && !e.endsWith('@glove.com')))];
    if (process.env.GMAIL_USER && !targetEmails.includes(process.env.GMAIL_USER)) {
      targetEmails.push(process.env.GMAIL_USER);
    }
    const uniqueUserIds = [...new Set(targetUserIds.map(id => id.toString()))];
    if (io) {
      alert.routes.forEach(roleRoom => {
        io.to(roleRoom).emit('newAlert', alert);
      });
      uniqueUserIds.forEach(userId => {
        io.to(`user:${userId}`).emit('newNotification', {
          id: alert._id || alert.id,
          title: `${alert.emoji || '🖐️'} ${alert.gesture}`,
          message: `Patient ${alert.patientName || 'Ravi'} at Bed ${alert.bed || '5'} needs ${alert.gesture}`,
          alert,
          timestamp: alert.timestamp || new Date().toLocaleTimeString(),
        });
      });
    }
    if (isConnected && uniqueUserIds.length > 0) {
      const notificationsToSave = uniqueUserIds.map(userId => ({
        recipient: userId,
        type: alert.priority === 'urgent' ? 'emergency' : 'alert',
        title: `${alert.emoji || '🖐️'} ${alert.gesture}`,
        message: `Bed ${alert.bed || '5'} · ${alert.patientName || 'Patient'}`,
        alert: alert._id || null,
        read: false,
      }));
      await Notification.insertMany(notificationsToSave);
    }
    sendAlertEmailBCC(targetEmails, alert).then(res => {
      if (res.success) {
        if (res.skipped) {
          console.log('ℹ️ [Email] No valid recipients — skipped.');
        } else if (res.mock) {
          console.log(`ℹ️ [Email] Mock BCC sent to ${res.recipientCount} recipients (Set GMAIL_USER & GMAIL_APP_PASSWORD in .env for real delivery)`);
        } else {
          console.log(`✅ [Email] BCC email delivered to ${res.recipientCount} recipients (ID: ${res.messageId})`);
        }
      } else {
        console.error(`❌ [Email] BCC delivery failed: ${res.error}`);
      }
    }).catch(err => {
      console.error('Error in BCC email delivery:', err.message);
    });
    return { success: true, notifiedUsersCount: uniqueUserIds.length };
  } catch (error) {
    console.error('Error in processAndBroadcastAlert:', error.message);
    return { success: false, error: error.message };
  }
};
module.exports = { processAndBroadcastAlert };
