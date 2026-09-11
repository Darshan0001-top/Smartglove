const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const LoginHistory = require('../models/LoginHistory');
const { protect, authorize } = require('../middleware/authMiddleware');
const { logActivity } = require('../services/loggerService');
const memoryStore = require('../services/memoryStore');
const isDBConnected = () => mongoose.connection.readyState === 1;
const passcodeAttempts = {};
const PASSCODE_MAX = 5;
const PASSCODE_LOCK_MS = 15 * 60 * 1000; 
router.post('/verify-passcode', protect, async (req, res) => {
  try {
    const userId = String(req.user._id);
    const now = Date.now();
    if (passcodeAttempts[userId] && passcodeAttempts[userId].lockedUntil > now) {
      const remaining = Math.ceil((passcodeAttempts[userId].lockedUntil - now) / 60000);
      return res.status(429).json({ success: false, error: `Too many failed attempts. Try again in ${remaining} minute(s).` });
    }
    const { passcode } = req.body;
    const secret = process.env.ADMIN_SECRET_PASSCODE || '8055';
    if (passcode !== secret) {
      if (!passcodeAttempts[userId]) passcodeAttempts[userId] = { count: 0, lockedUntil: 0 };
      passcodeAttempts[userId].count++;
      if (passcodeAttempts[userId].count >= PASSCODE_MAX) {
        passcodeAttempts[userId].lockedUntil = now + PASSCODE_LOCK_MS;
        passcodeAttempts[userId].count = 0;
        await logActivity(req, 'UNAUTHORIZED_ACCESS', 'Admin passcode locked due to max attempts', 'failed');
        return res.status(429).json({ success: false, error: 'Too many failed attempts. Locked for 15 minutes.' });
      }
      await logActivity(req, 'UNAUTHORIZED_ACCESS', `Failed admin passcode attempt (${passcodeAttempts[userId].count}/${PASSCODE_MAX})`, 'failed');
      return res.status(403).json({ success: false, error: 'Invalid passcode', remaining: PASSCODE_MAX - passcodeAttempts[userId].count });
    }
    delete passcodeAttempts[userId];
    await logActivity(req, 'ADMIN_ACTION', 'Admin passcode verified successfully');
    res.json({ success: true, message: 'Passcode verified' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/stats', protect, async (req, res) => {
  try {
    let users, totalLogs, totalLoginRecords, recentLogs;
    if (isDBConnected()) {
      users = await User.find({});
      totalLogs = await ActivityLog.countDocuments();
      totalLoginRecords = await LoginHistory.countDocuments();
      recentLogs = await ActivityLog.find({}).sort({ createdAt: -1 }).limit(10);
    } else {
      users = memoryStore.users;
      totalLogs = memoryStore.activityLogs.length;
      totalLoginRecords = memoryStore.loginHistories.length;
      recentLogs = memoryStore.activityLogs.slice(0, 10);
    }
    const stats = {
      totalUsers: users.length,
      patients: users.filter(u => u.role === 'patient').length,
      doctors: users.filter(u => u.role === 'doctor').length,
      nurses: users.filter(u => u.role === 'nurse').length,
      guardians: users.filter(u => u.role === 'guardian').length,
      sanitation: users.filter(u => u.role === 'sanitation').length,
      admins: users.filter(u => u.role === 'admin').length,
      online: users.filter(u => u.onlineStatus === 'online').length,
      offline: users.filter(u => u.onlineStatus !== 'online').length,
      active: users.filter(u => u.status !== 'disabled').length,
      disabled: users.filter(u => u.status === 'disabled').length,
      totalActivityLogs: totalLogs,
      totalLoginRecords,
    };
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const count = users.filter(u => {
        const created = u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : '';
        return created === dateStr;
      }).length;
      last7Days.push({ date: dateStr, label: dayLabel, count });
    }
    const roleDistribution = [
      { role: 'Patient', count: stats.patients, color: '#6366F1' },
      { role: 'Doctor', count: stats.doctors, color: '#EF9F27' },
      { role: 'Nurse', count: stats.nurses, color: '#10B981' },
      { role: 'Guardian', count: stats.guardians, color: '#E24B4A' },
      { role: 'Sanitation', count: stats.sanitation, color: '#8B5CF6' },
      { role: 'Admin', count: stats.admins, color: '#3B82F6' },
    ];
    res.json({ success: true, stats, last7Days, roleDistribution, recentLogs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/activity-logs', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20, action, role, status, search, startDate, endDate } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    let logs, total;
    if (isDBConnected()) {
      const filter = {};
      if (action) filter.action = action;
      if (role) filter.role = role;
      if (status) filter.status = status;
      if (search) {
        filter.$or = [
          { userName: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { action: { $regex: search, $options: 'i' } },
          { details: { $regex: search, $options: 'i' } },
        ];
      }
      if (startDate || endDate) {
        filter.date = {};
        if (startDate) filter.date.$gte = startDate;
        if (endDate) filter.date.$lte = endDate;
      }
      total = await ActivityLog.countDocuments(filter);
      logs = await ActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit));
    } else {
      let allLogs = await memoryStore.getActivityLogs({ action, role, status, search, startDate, endDate });
      total = allLogs.length;
      logs = allLogs.slice(skip, skip + parseInt(limit));
    }
    res.json({
      success: true,
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.delete('/activity-logs', protect, async (req, res) => {
  try {
    const { ids = [], all = false } = req.body;
    let deletedCount = 0;
    if (isDBConnected()) {
      if (all) {
        const result = await ActivityLog.deleteMany({});
        deletedCount = result.deletedCount;
      } else if (Array.isArray(ids) && ids.length > 0) {
        const result = await ActivityLog.deleteMany({ _id: { $in: ids } });
        deletedCount = result.deletedCount;
      } else {
        return res.status(400).json({ success: false, error: 'No log IDs specified for deletion' });
      }
    } else {
      deletedCount = await memoryStore.deleteActivityLogs(ids, all);
    }
    res.json({ success: true, message: `Successfully deleted ${deletedCount} activity log(s)`, deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/login-history', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20, userId, email, status, startDate, endDate } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    let records, total;
    if (isDBConnected()) {
      const filter = {};
      if (userId) filter.userId = userId;
      if (email) filter.email = { $regex: email, $options: 'i' };
      if (status) filter.status = status;
      if (startDate || endDate) {
        filter.loginTime = {};
        if (startDate) filter.loginTime.$gte = new Date(startDate);
        if (endDate) filter.loginTime.$lte = new Date(endDate + 'T23:59:59');
      }
      total = await LoginHistory.countDocuments(filter);
      records = await LoginHistory.find(filter).sort({ loginTime: -1 }).skip(skip).limit(parseInt(limit));
    } else {
      let allRecords = await memoryStore.getLoginHistories({ userId, email, status });
      total = allRecords.length;
      records = allRecords.slice(skip, skip + parseInt(limit));
    }
    res.json({
      success: true,
      records,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.delete('/login-history', protect, async (req, res) => {
  try {
    const { ids = [], all = false } = req.body;
    let deletedCount = 0;
    if (isDBConnected()) {
      if (all) {
        const result = await LoginHistory.deleteMany({});
        deletedCount = result.deletedCount;
      } else if (Array.isArray(ids) && ids.length > 0) {
        const result = await LoginHistory.deleteMany({ _id: { $in: ids } });
        deletedCount = result.deletedCount;
      } else {
        return res.status(400).json({ success: false, error: 'No record IDs specified for deletion' });
      }
    } else {
      deletedCount = await memoryStore.deleteLoginHistories(ids, all);
    }
    res.json({ success: true, message: `Successfully deleted ${deletedCount} login record(s)`, deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/users', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20, role, status, search, onlineStatus } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    let users, total;
    if (isDBConnected()) {
      const filter = {};
      if (role) filter.role = role;
      if (status) filter.status = status;
      if (onlineStatus) filter.onlineStatus = onlineStatus;
      if (search) {
        filter.$or = [
          { fullName: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ];
      }
      total = await User.countDocuments(filter);
      users = await User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit));
    } else {
      let allUsers = [...memoryStore.users];
      if (role) allUsers = allUsers.filter(u => u.role === role);
      if (status) allUsers = allUsers.filter(u => (u.status || 'active') === status);
      if (onlineStatus) allUsers = allUsers.filter(u => (u.onlineStatus || 'offline') === onlineStatus);
      if (search) {
        const s = search.toLowerCase();
        allUsers = allUsers.filter(u => u.fullName.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
      }
      total = allUsers.length;
      users = allUsers.slice(skip, skip + parseInt(limit));
    }
    res.json({
      success: true,
      users: users.map(u => ({
        _id: u._id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        phone: u.phone || '',
        status: u.status || 'active',
        onlineStatus: u.onlineStatus || 'offline',
        totalLogins: u.totalLogins || 0,
        profilePicture: u.profilePicture || '',
        createdAt: u.createdAt,
        lastLogin: u.lastLogin,
        lastActiveAt: u.lastActiveAt,
        isVerified: u.isVerified,
        googleId: u.googleId || null,
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/users/:id', protect, async (req, res) => {
  try {
    let user;
    if (isDBConnected()) {
      user = await User.findById(req.params.id);
    } else {
      user = await memoryStore.findUserById(req.params.id);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    let recentActivity, recentLogins;
    if (isDBConnected()) {
      recentActivity = await ActivityLog.find({ userId: String(user._id) }).sort({ createdAt: -1 }).limit(10);
      recentLogins = await LoginHistory.find({ userId: String(user._id) }).sort({ loginTime: -1 }).limit(10);
    } else {
      recentActivity = memoryStore.activityLogs.filter(l => l.userId === String(user._id)).slice(0, 10);
      recentLogins = memoryStore.loginHistories.filter(l => l.userId === String(user._id)).slice(0, 10);
    }
    res.json({
      success: true,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        status: user.status || 'active',
        onlineStatus: user.onlineStatus || 'offline',
        totalLogins: user.totalLogins || 0,
        profilePicture: user.profilePicture || '',
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
        lastActiveAt: user.lastActiveAt,
        isVerified: user.isVerified,
        googleId: user.googleId || null,
        assignedDoctor: user.assignedDoctor || '',
        assignedGuardian: user.assignedGuardian || '',
        assignedNurse: user.assignedNurse || '',
        assignedGlove: user.assignedGlove || '',
      },
      recentActivity,
      recentLogins,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.put('/users/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'disabled'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }
    let user;
    if (isDBConnected()) {
      user = await User.findById(req.params.id);
    } else {
      user = await memoryStore.findUserById(req.params.id);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    const oldStatus = user.status || 'active';
    user.status = status;
    await user.save({ validateBeforeSave: false });
    const action = status === 'disabled' ? 'USER_DISABLE' : 'USER_ENABLE';
    await logActivity(req, action, `${user.fullName} (${user.email}) status changed from ${oldStatus} to ${status}`);
    res.json({ success: true, user: { _id: user._id, status: user.status } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.put('/users/:id/role', protect, async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['patient', 'guardian', 'doctor', 'nurse', 'sanitation', 'admin'];
    if (!role || !validRoles.includes(role)) {
      return res.status(400).json({ success: false, error: 'Invalid role' });
    }
    let user;
    if (isDBConnected()) {
      user = await User.findById(req.params.id);
    } else {
      user = await memoryStore.findUserById(req.params.id);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    const oldRole = user.role;
    user.role = role;
    await user.save({ validateBeforeSave: false });
    await logActivity(req, 'ROLE_CHANGE', `${user.fullName} (${user.email}) role changed from ${oldRole} to ${role}`);
    res.json({ success: true, user: { _id: user._id, role: user.role } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.put('/users/:id/profile', protect, async (req, res) => {
  try {
    const { fullName, phone, assignedDoctor, assignedGuardian, assignedNurse, assignedGlove } = req.body;
    let user;
    if (isDBConnected()) {
      user = await User.findById(req.params.id);
    } else {
      user = await memoryStore.findUserById(req.params.id);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (fullName) user.fullName = fullName;
    if (phone !== undefined) user.phone = phone;
    if (assignedDoctor !== undefined) user.assignedDoctor = assignedDoctor;
    if (assignedGuardian !== undefined) user.assignedGuardian = assignedGuardian;
    if (assignedNurse !== undefined) user.assignedNurse = assignedNurse;
    if (assignedGlove !== undefined) user.assignedGlove = assignedGlove;
    await user.save({ validateBeforeSave: false });
    await logActivity(req, 'PROFILE_UPDATE', `Admin updated profile for ${user.fullName} (${user.email})`);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.delete('/users/:id', protect, async (req, res) => {
  try {
    let user;
    if (isDBConnected()) {
      user = await User.findById(req.params.id);
    } else {
      user = await memoryStore.findUserById(req.params.id);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own account' });
    }
    const deletedInfo = { fullName: user.fullName, email: user.email, role: user.role };
    if (isDBConnected()) {
      await User.findByIdAndDelete(req.params.id);
    } else {
      const idx = memoryStore.users.findIndex(u => u._id === req.params.id);
      if (idx !== -1) memoryStore.users.splice(idx, 1);
    }
    await logActivity(req, 'USER_DELETE', `Deleted user ${deletedInfo.fullName} (${deletedInfo.email})`);
    res.json({ success: true, message: `User ${deletedInfo.fullName} deleted` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
module.exports = router;
