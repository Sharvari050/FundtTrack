const express = require('express');
const controller = require('../controllers/feedbackController');
const { requireAdmin, requireLogin } = require('../middleware/auth');
const { feedbackLimiter, statusLimiter } = require('../middleware/rateLimits');

const router = express.Router();

router.post('/', feedbackLimiter, controller.submit);
router.get('/status/:code', statusLimiter, controller.status);
router.get('/mine', requireLogin, controller.mine);

router.get('/', requireAdmin, controller.list);
router.put('/:id', requireAdmin, controller.update);

module.exports = router;
