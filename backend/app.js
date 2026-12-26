// Builds the Express app. Order matters: a request passes through these
// lines from top to bottom until one of them sends a reply.
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { loadUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const frontend = path.join(__dirname, '../frontend');

// Security headers. Scripts may only come from this website, so an injected
// <script> would not run. HTTPS upgrades are left to the hosting server.
app.use(helmet({
  contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  strictTransportSecurity: false,
}));

// --- API ---
const api = express.Router();
api.use(express.json({ limit: '50kb' }));
api.use(cookieParser());
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
api.use(loadUser);
api.use('/auth', require('./routes/authRoutes'));
api.use('/dashboard', require('./routes/dashboardRoutes'));
api.use('/departments', require('./routes/departmentRoutes'));
api.use('/projects', require('./routes/projectRoutes'));
api.use('/vendors', require('./routes/vendorRoutes'));
api.use('/allocations', require('./routes/allocationRoutes'));
api.use('/transactions', require('./routes/transactionRoutes'));
api.use('/verification', require('./routes/verificationRoutes'));
api.use('/feedback', require('./routes/feedbackRoutes'));
api.use(notFound);
api.use(errorHandler);
app.use('/api', api);

// --- Website ---
app.get('/lib/chart.js', (req, res) => {
  res.sendFile(path.join(__dirname, '../node_modules/chart.js/dist/chart.umd.js'));
});
app.use(express.static(frontend));
app.use((req, res) => res.status(404).sendFile(path.join(frontend, '404.html')));

module.exports = app;
