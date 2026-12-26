const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate } = require('../utils/validate');
const { COOKIE_NAME } = require('../middleware/auth');

const cookieOptions = {
  httpOnly: true,                // JavaScript in the page cannot read it
  sameSite: 'strict',            // other websites cannot use it (stops CSRF)
  secure: config.isProduction,   // HTTPS only in production
};
// Compared when the email is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 12);

function startSession(res, user) {
  const token = jwt.sign({ userId: user.id }, config.jwtSecret, { expiresIn: `${config.jwtExpiresHours}h` });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: config.jwtExpiresHours * 3600 * 1000 });
}

const publicFields = ({ id, full_name, email, role }) => ({ id, full_name, email, role });

// bcrypt only reads the first 72 bytes, so longer passwords are refused.
function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password) > 72) {
    const problem = 'must be 10 to 72 characters';
    throw new ApiError(400, `password ${problem}`, { password: problem });
  }
}

async function register(req, res) {
  const data = validate({
    full_name: { type: 'string', required: true, min: 2, max: 100 },
    email: { type: 'email', required: true },
  }, req.body);
  const { password } = req.body;
  checkPassword(password);
  const hash = await bcrypt.hash(password, 12);
  // The role is fixed here: nobody can register themselves as an administrator.
  const result = await query(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'public')",
    [data.full_name, data.email, hash]);
  const user = { id: result.insertId, ...data, role: 'public' };
  startSession(res, user);
  res.status(201).json({ user: publicFields(user) });
}

async function login(req, res) {
  const { email } = validate({ email: { type: 'email', required: true } }, req.body);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const [user] = await query('SELECT * FROM users WHERE email = ? AND is_active = TRUE', [email]);
  const hash = user && user.password_hash.startsWith('$2') ? user.password_hash : DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);
  if (!matches || hash === DUMMY_HASH) throw new ApiError(401, 'Incorrect email or password.');
  startSession(res, user);
  res.json({ user: publicFields(user) });
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.json({ message: 'Logged out.' });
}

// Tells every page who is logged in, plus the interface settings.
function session(req, res) {
  res.json({ user: req.user, institution: config.institutionName, demoMode: config.demoMode });
}

module.exports = { register, login, logout, session };
