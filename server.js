require('dotenv').config();
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDatabase = require('./config/database');
const apiRoutes = require('./routes/api');
const authController = require('./controllers/authController');
const { requireAuth } = require('./middleware/auth');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
app.disable('x-powered-by');
if (isProduction) app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: 'expense.sid', secret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  resave: false, saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI, collectionName: 'sessions' }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: 1000 * 60 * 60 * 24 * 7 }
}));
app.use('/api/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }));
app.use('/api', apiRoutes);
app.get('/login', authController.loginPage);
app.get('/', requireAuth, (req, res) => res.sendFile(path.join(__dirname, 'public/index.html')));
app.use('/assets', express.static(path.join(__dirname, 'public')));
app.use((req, res) => res.status(404).send('Not found'));
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
  res.status(status).json({ message: status === 500 ? 'Something went wrong. Check the server log.' : err.message });
});

const port = Number(process.env.PORT) || 3000;
connectDatabase().then(() => app.listen(port, () => console.log(`Expense Tracker running at http://localhost:${port}`))).catch(err => { console.error(err); process.exit(1); });
