const path = require('path');
require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/db');
const { getSecret } = require('./utils/tokens');

// Fail fast if the login secret is missing, instead of running insecurely.
try {
  getSecret();
} catch (err) {
  console.error(`\n  ${err.message}\n  Copy env.example to .env and set JWT_SECRET.\n`);
  process.exit(1);
}

const app = express();
connectDB();

app.disable('x-powered-by');
app.use(cors(process.env.CORS_ORIGIN ? { origin: process.env.CORS_ORIGIN.split(',') } : undefined));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Basic security headers.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Old page addresses from the previous version of the site.
const LEGACY = {
  "/vendor-portal.html": "/sponsor-dashboard.html",
  "/institution-portal.html": "/college-dashboard.html",
  "/vendor-signin.html": "/signin.html?role=sponsor",
  "/institution-signin.html": "/signin.html?role=college",
  "/vendor-register.html": "/signup.html?role=sponsor",
  "/college-register.html": "/signup.html?role=college"
};
app.use((req, res, next) => (LEGACY[req.path] ? res.redirect(301, LEGACY[req.path]) : next()));

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.use('/api/vendors', require('./routes/vendors'));
app.use('/api/institutions', require('./routes/institutions'));
app.use('/api/quotes', require('./routes/quotes'));
app.use('/api/contact', require('./routes/contact'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/public', require('./routes/public'));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: 'Some of the details you entered are not valid.' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error('Server error:', err);
  res.status(status).json({ error: err.expose ? err.message : 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`CampusConnect running at http://localhost:${port}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
