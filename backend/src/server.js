require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const noteRoutes = require('./routes/noteRoutes');
const sharedRoutes = require('./routes/sharedRoutes');
const insightRoutes = require('./routes/insightRoutes');

// ─── App ─────────────────────────────────────────────────────────────────────

const app = express();

// ─── Security & utilities ────────────────────────────────────────────────────

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: function (origin, callback) {
      callback(null, true);
    },
    credentials: true,
  })
);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Global rate limiter (100 req / 15 min per IP)
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Stricter limiter for AI endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 10,
  message: { success: false, message: 'Too many AI requests. Slow down.' },
});

// ─── Routes ──────────────────────────────────────────────────────────────────

app.get('/health', (_, res) =>
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() })
);

app.use('/auth', authRoutes);
app.use('/notes', noteRoutes);
app.use('/notes/:id/generate-summary', aiLimiter); // apply AI limiter
app.use('/shared', sharedRoutes);
app.use('/insights', insightRoutes);

// 404 handler
app.use((req, res) =>
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` })
);

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ success: false, message: err.message || 'Internal server error.' });
});

// ─── Start ───────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀  Server running on http://localhost:${PORT}`);
  });
});

module.exports = app;
