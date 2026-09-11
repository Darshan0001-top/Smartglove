const bcrypt = require('bcryptjs');
const users = [];
const patients = [];
const alerts = [];
const notifications = [];
const prescriptions = [];
const appointments = [];
const activityLogs = [];
const loginHistories = [];
const seedDefaultData = async () => {
  if (users.length === 0) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('Password123!', salt);
    const adminPasswordHash = await bcrypt.hash('577201', salt);
    const defaultUsers = [
      {
        _id: 'mem_user_patient_1',
        fullName: 'Ravi Kumar',
        email: 'patient@glove.com',
        password: passwordHash,
        role: 'patient',
        isVerified: true,
        phone: '9876543210',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      },
      {
        _id: 'mem_user_doctor_1',
        fullName: 'Dr. Ananya Sharma',
        email: 'doctor@glove.com',
        password: passwordHash,
        role: 'doctor',
        isVerified: true,
        phone: '9876543211',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      },
      {
        _id: 'mem_user_nurse_1',
        fullName: 'Nurse Mary',
        email: 'nurse@glove.com',
        password: passwordHash,
        role: 'nurse',
        isVerified: true,
        phone: '9876543212',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      },
      {
        _id: 'mem_user_guardian_1',
        fullName: 'Suresh Kumar',
        email: 'guardian@glove.com',
        password: passwordHash,
        role: 'guardian',
        isVerified: true,
        phone: '9876543213',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      },
      {
        _id: 'mem_user_sanitation_1',
        fullName: 'Ramesh Sanitation',
        email: 'sanitation@glove.com',
        password: passwordHash,
        role: 'sanitation',
        isVerified: true,
        phone: '9876543214',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      },
      {
        _id: 'mem_user_admin_1',
        fullName: 'Admin User',
        email: 'admin@glove.com',
        password: adminPasswordHash,
        role: 'admin',
        isVerified: true,
        phone: '9876543200',
        status: 'active',
        onlineStatus: 'offline',
        totalLogins: 0,
        createdAt: new Date(),
        save: async function() { return this; }
      }
    ];
    users.push(...defaultUsers);
    patients.push({
      _id: 'mem_patient_1',
      userId: 'mem_user_patient_1',
      bed: '5',
      ward: 'ICU-3',
      vitals: { pulse: 78, temp: 98.6, sys: 120, dia: 80, sugar: 110, lastUpdated: new Date() }
    });
  }
};
seedDefaultData();
const memoryStore = {
  users,
  patients,
  alerts,
  notifications,
  prescriptions,
  appointments,
  activityLogs,
  loginHistories,
  async createUser(userData) {
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(userData.password, salt);
    const id = 'mem_user_' + Date.now() + Math.random().toString(36).substr(2, 4);
    const user = {
      _id: id,
      fullName: userData.fullName,
      email: userData.email.toLowerCase(),
      password: passwordHash,
      role: userData.role,
      phone: userData.phone || '',
      isVerified: userData.isVerified || false,
      otpCode: userData.otpCode || null,
      otpExpires: userData.otpExpires || null,
      profilePicture: '',
      resetPasswordToken: null,
      resetPasswordExpire: null,
      status: 'active',
      onlineStatus: 'offline',
      totalLogins: 0,
      createdAt: new Date(),
      matchPassword: async function(enteredPassword) {
        return await bcrypt.compare(enteredPassword, this.password);
      },
      save: async function() {
        const idx = users.findIndex(u => u._id === this._id);
        if (idx !== -1) users[idx] = this;
        return this;
      }
    };
    users.push(user);
    return user;
  },
  async findUserByEmail(email) {
    const user = users.find(u => u.email === email.toLowerCase());
    if (!user) return null;
    if (!user.matchPassword) {
      user.matchPassword = async function(enteredPassword) {
        return await bcrypt.compare(enteredPassword, this.password);
      };
    }
    if (!user.save) {
      user.save = async function() {
        const idx = users.findIndex(u => u._id === this._id);
        if (idx !== -1) users[idx] = this;
        return this;
      };
    }
    return user;
  },
  async findUserById(id) {
    const user = users.find(u => u._id === id || String(u._id) === String(id));
    if (!user) return null;
    if (!user.save) {
      user.save = async function() {
        const idx = users.findIndex(u => u._id === this._id);
        if (idx !== -1) users[idx] = this;
        return this;
      };
    }
    return user;
  },
  async createAlert(data) {
    const alert = {
      _id: 'mem_alert_' + Date.now(),
      gesture: data.gesture,
      emoji: data.emoji || '🖐️',
      priority: data.priority || 'normal',
      bed: data.bed || '5',
      patient: data.patient || null,
      patientName: data.patientName || 'Unknown Patient',
      routes: data.routes || ['nurse'],
      attendedBy: null,
      attendedAt: null,
      emailSent: data.emailSent || false,
      createdAt: new Date(),
      toObject: function() { return { ...this }; }
    };
    alerts.unshift(alert);
    return alert;
  },
  async getAlertsByRole(role) {
    return alerts.filter(a => a.routes.includes(role) && !a.attendedAt);
  },
  async attendAlert(alertId, userId) {
    const alert = alerts.find(a => a._id === alertId);
    if (alert) {
      alert.attendedBy = userId;
      alert.attendedAt = new Date();
      alert.save = async function() { return this; };
    }
    return alert;
  },
  async createActivityLog(data) {
    const now = new Date();
    const log = {
      _id: 'mem_log_' + Date.now() + Math.random().toString(36).substr(2, 4),
      userId: data.userId || '',
      userName: data.userName || 'Unknown',
      email: data.email || '',
      role: data.role || '',
      action: data.action,
      date: data.date || now.toISOString().split('T')[0],
      time: data.time || now.toLocaleTimeString('en-IN', { hour12: false }),
      ipAddress: data.ipAddress || '',
      device: data.device || 'Unknown',
      browser: data.browser || 'Unknown',
      os: data.os || 'Unknown',
      status: data.status || 'success',
      details: data.details || '',
      createdAt: now,
    };
    activityLogs.unshift(log);
    return log;
  },
  async getActivityLogs(query = {}) {
    let logs = [...activityLogs];
    if (query.action) logs = logs.filter(l => l.action === query.action);
    if (query.role) logs = logs.filter(l => l.role === query.role);
    if (query.status) logs = logs.filter(l => l.status === query.status);
    if (query.search) {
      const s = query.search.toLowerCase();
      logs = logs.filter(l => (l.userName || '').toLowerCase().includes(s) || (l.email || '').toLowerCase().includes(s) || (l.action || '').toLowerCase().includes(s));
    }
    if (query.startDate) logs = logs.filter(l => l.date >= query.startDate);
    if (query.endDate) logs = logs.filter(l => l.date <= query.endDate);
    return logs;
  },
  async createLoginHistory(data) {
    const now = new Date();
    const record = {
      _id: 'mem_lh_' + Date.now() + Math.random().toString(36).substr(2, 4),
      userId: data.userId || '',
      userName: data.userName || 'Unknown',
      email: data.email || '',
      role: data.role || '',
      loginTime: data.loginTime || now,
      logoutTime: data.logoutTime || null,
      browser: data.browser || 'Unknown',
      os: data.os || 'Unknown',
      device: data.device || 'Unknown',
      ipAddress: data.ipAddress || '',
      location: data.location || 'Unknown',
      status: data.status || 'success',
      sessionDuration: data.sessionDuration || 0,
      reason: data.reason || '',
      createdAt: now,
    };
    loginHistories.unshift(record);
    return record;
  },
  async getLoginHistories(query = {}) {
    let records = [...loginHistories];
    if (query.userId) records = records.filter(r => r.userId === query.userId);
    if (query.email) records = records.filter(r => r.email === query.email);
    if (query.status) records = records.filter(r => r.status === query.status);
    return records;
  },
  async deleteActivityLogs(ids = [], all = false) {
    if (all) {
      const count = activityLogs.length;
      activityLogs.length = 0;
      return count;
    }
    const idSet = new Set(ids.map(String));
    let deleted = 0;
    for (let i = activityLogs.length - 1; i >= 0; i--) {
      if (idSet.has(String(activityLogs[i]._id))) {
        activityLogs.splice(i, 1);
        deleted++;
      }
    }
    return deleted;
  },
  async deleteLoginHistories(ids = [], all = false) {
    if (all) {
      const count = loginHistories.length;
      loginHistories.length = 0;
      return count;
    }
    const idSet = new Set(ids.map(String));
    let deleted = 0;
    for (let i = loginHistories.length - 1; i >= 0; i--) {
      if (idSet.has(String(loginHistories[i]._id))) {
        loginHistories.splice(i, 1);
        deleted++;
      }
    }
    return deleted;
  }
};
module.exports = memoryStore;
