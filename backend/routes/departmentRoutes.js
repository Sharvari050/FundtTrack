const express = require('express');
const controller = require('../controllers/departmentController');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Anyone can read
router.get('/', controller.list);
router.get('/:id', controller.getOne);

// Only administrators can change data
router.post('/', requireAdmin, controller.create);
router.put('/:id', requireAdmin, controller.update);
router.delete('/:id', requireAdmin, controller.remove);

module.exports = router;
