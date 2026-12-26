// Who is calling, and what are they allowed to do?
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');

const COOKIE_NAME = 'fundttrack_token';

// Runs on every API request. Sets req.user, or null for anonymous visitors.
async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies[COOKIE_NAME];
  if (token) {
    let payload = null;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      res.clearCookie(COOKIE_NAME); // expired or tampered with
    }
    if (payload) {
      // Read the role from the database, not the token, so that disabling an
      // account or changing its role works immediately.
      const [user] = await query(
        'SELECT id, full_name, email, role FROM users WHERE id = ? AND is_active = TRUE', [payload.userId]);
      req.user = user || null;
    }
  }
  next();
}

function requireLogin(req, res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue.');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) throw new ApiError(401, 'Please log in to continue.');
  if (req.user.role !== 'admin') throw new ApiError(403, 'Only administrators can do this.');
  next();
}

module.exports = { COOKIE_NAME, loadUser, requireLogin, requireAdmin };
