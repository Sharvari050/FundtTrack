const express = require('express');
const controller = require('../controllers/verificationController');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// The history of a single transaction is public: GET /api/transactions/:id
router.get('/', requireAdmin, controller.history);
router.post('/:transactionId', requireAdmin, controller.updateStatus);

module.exports = router;
