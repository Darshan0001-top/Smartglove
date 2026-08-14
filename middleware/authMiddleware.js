const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const memoryStore = require('../services/memoryStore');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'glove_jwt_secret_key_2026');

    if (mongoose.connection.readyState === 1) {
      try {
        req.user = await User.findById(decoded.id);
      } catch (dbErr) {
        // DB error (e.g. transient connection issue) — fall back to memory store
        console.error('Auth middleware DB error, falling back to memory store:', dbErr.message);
        req.user = await memoryStore.findUserById(decoded.id);
      }
    } else {
      req.user = await memoryStore.findUserById(decoded.id);
    }

    if (!req.user) {
      // Token is valid but user not found — session is stale, not a lookup error
      return res.status(401).json({ success: false, error: 'Session expired. Please log in again.' });
    }

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, error: 'Not authorized, token failed' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Not authenticated' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `User role '${req.user.role}' is not authorized to access this route`
      });
    }

    next();
  };
};

const optionalAuth = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'glove_jwt_secret_key_2026');
      req.user = await User.findById(decoded.id);
    } catch (e) {
      // Ignore token failure for optional auth
    }
  }
  next();
};

module.exports = { protect, authorize, optionalAuth };
