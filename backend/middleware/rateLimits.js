// Slows down password guessing and feedback spam.
const { rateLimit } = require('express-rate-limit');

const limiter = (minutes, limit, message, extra = {}) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: message },
  ...extra,
});

module.exports = {
  // Only failed logins count, so normal use never locks anyone out.
  loginLimiter: limiter(15, 10, 'Too many failed logins. Try again in 15 minutes.', { skipSuccessfulRequests: true }),
  registerLimiter: limiter(60, 10, 'Too many new accounts from this address. Try again later.'),
  feedbackLimiter: limiter(60, 20, 'Too many submissions. Try again later.'),
  statusLimiter: limiter(15, 60, 'Too many status checks. Try again later.'),
};
