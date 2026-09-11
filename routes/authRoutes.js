const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const passport = require('passport');
const mongoose = require('mongoose');
const User = require('../models/User');
const Patient = require('../models/Patient');
const { protect } = require('../middleware/authMiddleware');
const { sendResetPasswordEmail, sendOTPEmail } = require('../services/emailService');
const memoryStore = require('../services/memoryStore');
const { logActivity, logLogin, logLogout } = require('../services/loggerService');
const JWT_SECRET = process.env.JWT_SECRET || 'glove_jwt_secret_key_2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'glove_jwt_refresh_secret_2026';
const isDBConnected = () => mongoose.connection.readyState === 1;
const generateAccessToken = (userId) => {
  return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: '1d' });
};
const generateRefreshToken = (userId) => {
  return jwt.sign({ id: userId }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
};
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};
router.post('/signup', async (req, res) => {
  try {
    const { fullName, email, password, role, phone, bed, ward } = req.body;
    if (!fullName || !email || !password || !role) {
      return res.status(400).json({ success: false, error: 'Please provide full name, email, password, and role' });
    }
    let existingUser;
    if (isDBConnected()) {
      existingUser = await User.findOne({ email: email.toLowerCase() });
    } else {
      existingUser = await memoryStore.findUserByEmail(email);
    }
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'An account with this email already exists. Please click Login — you can access and switch between all 5 roles with your single account!' });
    }
    const otpCode = generateOTP();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); 
    let user;
    if (isDBConnected()) {
      user = await User.create({
        fullName,
        email: email.toLowerCase(),
        password,
        role,
        phone: phone || '',
        isVerified: false,
        otpCode,
        otpExpires,
      });
      if (role === 'patient') {
        await Patient.create({
          userId: user._id,
          bed: bed || '5',
          ward: ward || '3',
        });
      }
    } else {
      user = await memoryStore.createUser({
        fullName,
        email: email.toLowerCase(),
        password,
        role,
        phone: phone || '',
        isVerified: false,
        otpCode,
        otpExpires,
      });
    }
    sendOTPEmail(user.email, otpCode).catch(err => console.error('❌ Signup OTP email delivery error:', err.message));
    logActivity(req, 'REGISTER', `New user registered: ${user.fullName} (${user.email}) as ${role}`, 'success', user).catch(() => {});
    res.status(201).json({
      success: true,
      requiresOtp: true,
      email: user.email,
      message: 'Registration successful! Please verify the 6-digit OTP sent to your email.',
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
router.post('/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, error: 'Email required' });
    let user;
    if (isDBConnected()) {
      user = await User.findOne({ email: email.toLowerCase() }).select('+otpCode +otpExpires');
    } else {
      user = await memoryStore.findUserByEmail(email);
    }
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    const otpCode = generateOTP();
    user.otpCode = otpCode;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    sendOTPEmail(user.email, otpCode).catch(err => console.error('❌ Resend OTP email delivery error:', err.message));
    res.json({
      success: true,
      email: user.email,
      message: 'A new 6-digit OTP code has been sent to your email.',
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: 'Email and 6-digit OTP required' });
    }
    let user;
    if (isDBConnected()) {
      try {
        user = await User.findOne({ email: email.toLowerCase() }).select('+otpCode +otpExpires');
      } catch (dbErr) {
        console.error('DB lookup error in verify-otp, falling back to memory store:', dbErr.message);
      }
    }
    if (!user) {
      user = await memoryStore.findUserByEmail(email);
    }
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    if (!user.otpCode || user.otpCode !== otp.trim()) {
      return res.status(400).json({ success: false, error: 'Invalid OTP code. Please check and try again.' });
    }
    if (user.otpExpires && new Date(user.otpExpires) < new Date()) {
      return res.status(400).json({ success: false, error: 'OTP code has expired. Please request a new one.' });
    }
    user.isVerified = true;
    user.otpCode = undefined;
    user.otpExpires = undefined;
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    user.refreshToken = refreshToken;
    user.lastLogin = new Date();
    user.onlineStatus = 'online';
    user.totalLogins = (user.totalLogins || 0) + 1;
    await user.save({ validateBeforeSave: false });
    await logActivity(req, 'OTP_VERIFIED', `OTP verified for ${user.email}`, 'success', user);
    const loginRecord = await logLogin(req, user, 'success');
    res.cookie('token', accessToken, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000, sameSite: 'lax', path: '/' });
    res.json({
      success: true,
      token: accessToken,
      refreshToken,
      loginHistoryId: loginRecord?._id || null,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        profilePicture: user.profilePicture || '',
      },
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Please provide email and password' });
    }
    let user;
    if (isDBConnected()) {
      try {
        user = await User.findOne({ email: email.toLowerCase() }).select('+password');
      } catch (dbErr) {
        console.error('DB lookup error, falling back to memory store:', dbErr.message);
      }
    }
    if (!user) {
      user = await memoryStore.findUserByEmail(email);
    }
    if (!user) {
      const hasDB = process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('replace_me');
      if (!hasDB) {
        return res.status(401).json({
          success: false,
          error: 'Account not found. Server is running without MONGODB_URI on Vercel, so temporary accounts reset when idle. Please Sign Up again or configure MONGODB_URI in Vercel.'
        });
      }
      return res.status(401).json({ success: false, error: 'No account found with this email. Please click Sign Up to create an account.' });
    }
    let isMatch = false;
    if (user.comparePassword) {
      isMatch = await user.comparePassword(password);
    } else if (user.matchPassword) {
      isMatch = await user.matchPassword(password);
    }
    if (!isMatch) {
      await logLogin(req, { _id: user._id, fullName: user.fullName, email: email, role: user.role }, 'failed', 'Invalid password');
      return res.status(401).json({ success: false, error: `Incorrect password for ${email}. Please re-type your password or click Forgot Password.` });
    }
    if (user.status === 'disabled') {
      await logLogin(req, user, 'failed', 'Account disabled');
      return res.status(403).json({ success: false, error: 'Your account has been disabled. Contact administrator.' });
    }
    if (user.isVerified) {
      const accessToken = generateAccessToken(user._id);
      const refreshToken = generateRefreshToken(user._id);
      user.refreshToken = refreshToken;
      user.lastLogin = new Date();
      user.onlineStatus = 'online';
      user.totalLogins = (user.totalLogins || 0) + 1;
      await user.save({ validateBeforeSave: false });
      await logActivity(req, 'LOGIN', `User logged in: ${user.fullName} (${user.email})`, 'success', user);
      const loginRecord = await logLogin(req, user, 'success');
      res.cookie('token', accessToken, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000, sameSite: 'lax', path: '/' });
      return res.json({
        success: true,
        token: accessToken,
        refreshToken,
        loginHistoryId: loginRecord?._id || null,
        user: {
          id: user._id,
          _id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          profilePicture: user.profilePicture || '',
        },
      });
    }
    const otpCode = generateOTP();
    user.otpCode = otpCode;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    sendOTPEmail(user.email, otpCode).catch(err => console.error('❌ Login OTP email delivery error:', err.message));
    res.json({
      success: true,
      requiresOtp: true,
      email: user.email,
      message: 'First-time verification required. Please enter the 6-digit OTP sent to your email.',
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(401).json({ success: false, error: 'Refresh token required' });
  }
  try {
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id).select('+refreshToken');
    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ success: false, error: 'Invalid refresh token' });
    }
    const newAccessToken = generateAccessToken(user._id);
    res.cookie('token', newAccessToken, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000, sameSite: 'lax', path: '/' });
    res.json({ success: true, token: newAccessToken });
  } catch (error) {
    res.status(401).json({ success: false, error: 'Expired or invalid refresh token' });
  }
});
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: 'Email address required' });
    }
    let user;
    if (isDBConnected()) {
      user = await User.findOne({ email: email.toLowerCase() });
    } else {
      user = await memoryStore.findUserByEmail(email);
    }
    if (!user) {
      return res.status(404).json({ success: false, error: 'User with this email not found' });
    }
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = Date.now() + 30 * 60 * 1000; 
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = expires;
    if (isDBConnected()) {
      await user.save({ validateBeforeSave: false });
    } else {
      await user.save();
    }
    const clientUrl = process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`;
    const resetUrl = `${clientUrl}/reset-password.html?token=${resetToken}`;
    await sendResetPasswordEmail(user.email, resetUrl);
    res.json({ success: true, message: `Password reset link sent to ${user.email}` });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, error: 'Token and new password required' });
    }
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    let user;
    if (isDBConnected()) {
      user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() },
      });
    } else {
      user = memoryStore.users.find(u =>
        u.resetPasswordToken === hashedToken &&
        u.resetPasswordExpires && u.resetPasswordExpires > Date.now()
      );
    }
    if (!user) {
      return res.status(400).json({ success: false, error: 'Invalid or expired password reset token' });
    }
    if (isDBConnected()) {
      user.password = password;
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();
    } else {
      const bcrypt = require('bcryptjs');
      const salt = await bcrypt.genSalt(12);
      user.password = await bcrypt.hash(password, salt);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();
    }
    res.json({ success: true, message: 'Password has been reset successfully. Please log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
router.get('/me', protect, async (req, res) => {
  const u = req.user;
  const safe = {
    id: u._id,
    _id: u._id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    status: u.status,
    isVerified: u.isVerified,
    phone: u.phone || '',
    profilePicture: u.profilePicture || '',
    onlineStatus: u.onlineStatus,
    totalLogins: u.totalLogins,
    lastLogin: u.lastLogin,
    assignedDoctor: u.assignedDoctor,
    assignedGuardian: u.assignedGuardian,
    assignedNurse: u.assignedNurse,
    assignedGlove: u.assignedGlove,
    createdAt: u.createdAt,
  };
  res.json({ success: true, user: safe });
});
router.post('/logout', protect, async (req, res) => {
  if (req.user) {
    req.user.refreshToken = undefined;
    req.user.onlineStatus = 'offline';
    req.user.lastActiveAt = new Date();
    await req.user.save({ validateBeforeSave: false });
    await logLogout(req, String(req.user._id));
  }
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out successfully' });
});
module.exports = router;
