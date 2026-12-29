const express = require('express');
const path = require('path');
const store = require('./lib/store');
const {
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getHomeForRole,
  createAuthMiddleware
} = require('./lib/auth');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const { attachUser, requireAuth, requireRole } = createAuthMiddleware(store.getUserById);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(attachUser);

function wantsJson(req) {
  return req.is('application/json') || (req.headers.accept || '').includes('application/json');
}

// ── PUBLIC & AUTH PAGES ──────────────────────────────────

app.get('/', (req, res) => {
  res.render('welcome');
});

app.get('/signin', (req, res) => {
  if (req.user) return res.redirect(getHomeForRole(req.user.role));
  res.render('signin', { error: null });
});

app.get('/signup', (req, res) => {
  if (req.user) return res.redirect(getHomeForRole(req.user.role));
  res.render('signup', { districts: store.BANGLADESH_DISTRICTS, error: null });
});

app.get('/staff-signin', (req, res) => {
  if (req.user && (req.user.role === 'authority' || req.user.role === 'admin')) {
    return res.redirect(getHomeForRole(req.user.role));
  }
  res.render('staff-signin', { error: null });
});

app.get('/logout-success', (req, res) => {
  res.render('logout-success');
});

// ── AUTH HANDLERS ────────────────────────────────────────

app.post('/signin', (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    if (wantsJson(req)) return res.status(400).json({ error: 'Please enter your email and password.' });
    return res.status(400).render('signin', { error: 'Please enter your email and password.' });
  }

  const user = store.getUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    if (wantsJson(req)) return res.status(401).json({ error: 'Invalid email or password.' });
    return res.status(401).render('signin', { error: 'Invalid email or password.' });
  }

  setSessionCookie(res, user.id);
  const redirectTo = getHomeForRole(user.role);
  if (wantsJson(req)) return res.json({ redirectTo, role: user.role });
  return res.redirect(redirectTo);
});

app.post('/signup', (req, res) => {
  const { name, email, phone = '', district, password } = req.body;
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof email !== 'string' || !email.trim() ||
    typeof district !== 'string' || !district.trim() ||
    typeof password !== 'string' || password.length < 6
  ) {
    const msg = 'Name, email, district, and a password of at least 6 characters are required.';
    if (wantsJson(req)) return res.status(400).json({ error: msg });
    return res.status(400).render('signup', { districts: store.BANGLADESH_DISTRICTS, error: msg });
  }

  if (store.getUserByEmail(email)) {
    const msg = 'An account with that email already exists.';
    if (wantsJson(req)) return res.status(409).json({ error: msg });
    return res.status(409).render('signup', { districts: store.BANGLADESH_DISTRICTS, error: msg });
  }

  // Public registration always creates a citizen account; staff roles cannot be self-assigned.
  const user = store.createUser({
    name,
    email,
    phone: typeof phone === 'string' ? phone : '',
    district,
    role: 'citizen',
    password
  });

  setSessionCookie(res, user.id);
  if (wantsJson(req)) return res.status(201).json({ redirectTo: '/citizen', role: user.role });
  return res.redirect('/citizen');
});

app.post('/staff-signin', (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    if (wantsJson(req)) return res.status(400).json({ error: 'Official email and password are required.' });
    return res.status(400).render('staff-signin', { error: 'Official email and password are required.' });
  }

  const user = store.getUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    if (wantsJson(req)) return res.status(401).json({ error: 'Invalid staff credentials.' });
    return res.status(401).render('staff-signin', { error: 'Invalid staff credentials.' });
  }

  if (user.role !== 'authority' && user.role !== 'admin') {
    const msg = 'This portal is restricted to Authority and Admin accounts.';
    if (wantsJson(req)) return res.status(403).json({ error: msg });
    return res.status(403).render('staff-signin', { error: msg });
  }

  setSessionCookie(res, user.id);
  const redirectTo = getHomeForRole(user.role);
  if (wantsJson(req)) return res.json({ redirectTo, role: user.role });
  return res.redirect(redirectTo);
});

app.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.redirect('/logout-success');
});

// ── CITIZEN PAGES ────────────────────────────────────────

app.get('/citizen', requireRole('citizen'), (req, res) => {
  res.render('citizen', {
    user: req.user,
    reports: store.listReports({ uid: req.user.id }),
    districts: store.BANGLADESH_DISTRICTS,
    categories: store.REPORT_CATEGORIES,
    qaChips: store.listQa({ includeDisabled: false }).slice(0, 4),
    activeCentersCount: store.listCenters({ status: 'Verified' }).length
  });
});

app.get('/centers', requireRole('citizen'), (req, res) => {
  const selectedDistrict = typeof req.query.district === 'string' ? req.query.district.trim() : '';
  const centers = store.listCenters({ status: 'Verified', district: selectedDistrict });
  res.render('centers', {
    user: req.user,
    centers,
    selectedDistrict,
    districts: store.BANGLADESH_DISTRICTS
  });
});

app.get('/donate', requireRole('citizen'), (req, res) => {
  res.render('donate', {
    user: req.user,
    centers: store.listCenters({ status: 'Verified' }),
    donations: store.listDonations({ uid: req.user.id }),
    prices: store.DONATION_UNIT_PRICES
  });
});

app.get('/profile', requireAuth, (req, res) => {
  res.render('profile', {
    user: req.user,
    reports: store.listReports({ uid: req.user.id }),
    donations: store.listDonations({ uid: req.user.id }),
    districts: store.BANGLADESH_DISTRICTS
  });
});

// ── STAFF PAGES ──────────────────────────────────────────

app.get('/authority', requireRole('authority'), (req, res) => {
  const selectedDistrict = typeof req.query.district === 'string' ? req.query.district.trim() : '';
  res.render('authority', {
    user: req.user,
    reports: store.listReports({ district: selectedDistrict }),
    stats: store.getAuthorityStats(),
    selectedDistrict,
    districts: store.BANGLADESH_DISTRICTS
  });
});

app.get('/admin', requireRole('admin'), (req, res) => {
  res.render('admin', {
    user: req.user,
    qaList: store.listQa({ includeDisabled: true }),
    centers: store.listCenters(),
    analytics: store.getAdminAnalytics(),
    districts: store.BANGLADESH_DISTRICTS
  });
});

// ── API ROUTES ───────────────────────────────────────────

app.post('/api/chat', requireRole('citizen'), (req, res) => {
  const message = typeof req.body.message === 'string' ? req.body.message : '';
  res.json({ reply: store.answerChatQuery(message) });
});

app.get('/api/reports', requireAuth, (req, res) => {
  const reports = req.user.role === 'citizen'
    ? store.listReports({ uid: req.user.id })
    : store.listReports();
  res.json({ reports });
});

app.post('/api/reports', requireRole('citizen'), (req, res) => {
  const { category, title, district, description = '', urgent = false } = req.body;
  if (
    typeof category !== 'string' || !category.trim() ||
    typeof title !== 'string' || !title.trim() ||
    typeof district !== 'string' || !district.trim()
  ) {
    return res.status(400).json({ error: 'Category, issue summary, and district are required.' });
  }

  const report = store.createReport({
    uid: req.user.id,
    reporterName: req.user.name,
    category,
    title,
    district,
    description: typeof description === 'string' ? description : '',
    urgent: Boolean(urgent)
  });

  res.status(201).json({ report });
});

app.patch('/api/reports/:id/status', requireRole('authority'), (req, res) => {
  const { status } = req.body;
  if (status !== 'Rescue sent' && status !== 'Resolved') {
    return res.status(400).json({ error: 'Status must be Rescue sent or Resolved.' });
  }

  const report = store.updateReportStatus(req.params.id, status);
  if (!report) return res.status(404).json({ error: 'Report not found.' });

  res.json({ report, stats: store.getAuthorityStats() });
});

app.patch('/api/reports/:id/note', requireRole('authority'), (req, res) => {
  const { note } = req.body;
  if (typeof note !== 'string' || !note.trim()) {
    return res.status(400).json({ error: 'Please enter a response note.' });
  }

  const report = store.updateReportNote(req.params.id, note);
  if (!report) return res.status(404).json({ error: 'Report not found.' });

  res.json({ report });
});

app.post('/api/donations', requireRole('citizen'), (req, res) => {
  const water = Math.max(0, Math.floor(Number(req.body.water) || 0));
  const food = Math.max(0, Math.floor(Number(req.body.food) || 0));
  const candles = Math.max(0, Math.floor(Number(req.body.candles) || 0));
  if (water + food + candles <= 0) {
    return res.status(400).json({ error: 'Select at least one relief item to donate.' });
  }

  let centerName = 'General Relief Pool';
  const centerId = typeof req.body.centerId === 'string' ? req.body.centerId.trim() : '';
  if (centerId) {
    const center = store.getCenterById(centerId);
    if (!center || center.status !== 'Verified') {
      return res.status(400).json({ error: 'Please choose a verified relief center.' });
    }
    centerName = center.name;
  }

  const donation = store.createDonation({
    uid: req.user.id,
    donorName: req.user.name,
    centerId,
    centerName,
    water,
    food,
    candles
  });

  res.status(201).json({ donation });
});

app.get('/api/centers', requireAuth, (req, res) => {
  const centers = req.user.role === 'admin'
    ? store.listCenters()
    : store.listCenters({ status: 'Verified' });
  res.json({ centers });
});

app.post('/api/centers', requireRole('citizen', 'admin'), (req, res) => {
  const { name, org, district, address } = req.body;
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof org !== 'string' || !org.trim() ||
    typeof district !== 'string' || !district.trim() ||
    typeof address !== 'string' || !address.trim()
  ) {
    return res.status(400).json({ error: 'Name, organization, district, and address are required.' });
  }

  const center = store.createCenter({
    name,
    org,
    district,
    address,
    status: req.user.role === 'admin' ? 'Verified' : 'Pending'
  });

  res.status(201).json({ center, analytics: store.getAdminAnalytics() });
});

app.patch('/api/centers/:id', requireRole('admin'), (req, res) => {
  const center = store.updateCenter(req.params.id, req.body || {});
  if (!center) return res.status(404).json({ error: 'Relief center not found.' });
  res.json({ center, analytics: store.getAdminAnalytics() });
});

app.delete('/api/centers/:id', requireRole('admin'), (req, res) => {
  const deleted = store.deleteCenter(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Relief center not found.' });
  res.json({ deleted: true, analytics: store.getAdminAnalytics() });
});

app.post('/api/qa', requireRole('admin'), (req, res) => {
  const { question, keyword, answer } = req.body;
  if (
    typeof question !== 'string' || !question.trim() ||
    typeof keyword !== 'string' || !keyword.trim() ||
    typeof answer !== 'string' || !answer.trim()
  ) {
    return res.status(400).json({ error: 'Question, keywords, and answer are required.' });
  }

  const entry = store.createQa({ question, keyword, answer, status: 'Active' });
  res.status(201).json({ entry });
});

app.patch('/api/qa/:id', requireRole('admin'), (req, res) => {
  const entry = store.updateQa(req.params.id, req.body || {});
  if (!entry) return res.status(404).json({ error: 'Q&A entry not found.' });
  res.json({ entry });
});

app.patch('/api/profile', requireAuth, (req, res) => {
  const { name, phone, district, currentPassword, newPassword } = req.body;
  const fullUser = store.getUserById(req.user.id);
  if (!fullUser) return res.status(404).json({ error: 'User not found.' });

  const updates = {};
  if (typeof name === 'string' && name.trim()) updates.name = name;
  if (typeof phone === 'string') updates.phone = phone;
  if (typeof district === 'string' && district.trim()) updates.district = district;

  if (typeof newPassword === 'string' && newPassword.length > 0) {
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    if (!verifyPassword(currentPassword || '', fullUser.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    updates.password = newPassword;
  }

  const updated = store.updateUser(req.user.id, updates);
  res.json({
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      district: updated.district,
      role: updated.role
    }
  });
});

// ── START ────────────────────────────────────────────────
const MAX_PORT_ATTEMPTS = 10;

function startServer(port = PORT, attempt = 0) {
  const server = app.listen(port);

  server.once('listening', () => {
    console.log(`\n✅  Bartaa is running at http://localhost:${port}\n`);
  });

  server.once('error', (error) => {
    if (error.code === 'EADDRINUSE' && attempt < MAX_PORT_ATTEMPTS - 1) {
      const nextPort = port + 1;
      console.warn(`Port ${port} is already in use. Trying port ${nextPort}...`);
      startServer(nextPort, attempt + 1);
      return;
    }

    console.error(`Unable to start Bartaa on port ${port}:`, error.message);
    process.exitCode = 1;
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
