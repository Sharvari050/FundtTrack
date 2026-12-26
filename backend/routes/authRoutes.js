const express = require('express');
const controller = require('../controllers/authController');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimits');

const router = express.Router();

router.post('/register', registerLimiter, controller.register);
router.post('/login', loginLimiter, controller.login);
router.post('/logout', controller.logout);
router.get('/session', controller.session);

module.exports = router;
