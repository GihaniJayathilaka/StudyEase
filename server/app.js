const path = require('path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const moodRoutes = require('./routes/moods');
const journalRoutes = require('./routes/journals');
const taskRoutes = require('./routes/tasks');
const aiRoutes = require('./routes/ai');
const dashboardRoutes = require('./routes/dashboard');
const { errorHandler, notFound } = require('./middleware/error');

const app = express();

// Security headers. The CSP allows our own files plus the Chart.js CDN, Google Fonts
// and YouTube video thumbnails/players on the home page.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
        frameSrc: ['https://www.youtube-nocookie.com'],
        connectSrc: ["'self'"],
      },
    },
  })
);

app.use(express.json({ limit: '100kb' }));

// General API limit, plus a stricter one on login/register to slow down password guessing.
// Session refresh is skipped: it needs a valid login, so it can't be used to guess passwords,
// and students on the same campus network would otherwise share the 30-request budget.
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 500 }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skip: (req) => req.path === '/refresh' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/moods', moodRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use('/api', notFound);
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.use(errorHandler);

module.exports = app;