const express = require('express');
const controller = require('../controllers/dashboardController');

const router = express.Router();

router.get('/summary', controller.summary);
router.get('/charts', controller.charts);
router.get('/sankey', controller.sankey);
router.get('/alerts', controller.alerts);

module.exports = router;
