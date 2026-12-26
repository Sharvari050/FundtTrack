const express = require('express');
const controller = require('../controllers/transactionController');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Anyone can read
router.get('/', controller.list);
router.get('/:id', controller.getOne);

// Only administrators can change data
router.post('/', requireAdmin, controller.create);
router.put('/:id', requireAdmin, controller.update);

module.exports = router;
