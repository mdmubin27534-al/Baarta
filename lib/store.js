const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const BANGLADESH_DISTRICTS = [
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura',
  'Brahmanbaria', 'Chandpur', 'Chattogram', 'Chuadanga', "Cox's Bazar", 'Cumilla',
  'Dhaka', 'Dinajpur', 'Faridpur', 'Feni', 'Gaibandha', 'Gazipur',
  'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokathi', 'Jhenaidah',
  'Joypurhat', 'Khagrachari', 'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia',
  'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura', 'Manikganj', 'Meherpur',
  'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
  'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna',
  'Panchagarh', 'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati',
  'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj',
  'Sylhet', 'Tangail', 'Thakurgaon'
];

const REPORT_CATEGORIES = [
  'Rescue needed',
  'Medical emergency',
  'Road blocked',
  'Food & water shortage',
  'Shelter capacity'
];

const DONATION_UNIT_PRICES = {
  water: 20,
  food: 60,
  candles: 15
};

function createSeedData() {
  const now = Date.now();
  return {
    users: [
      {
        id: 'user-citizen-1',
        name: 'Bishnu Roy',
        email: 'citizen@bartaa.org',
        phone: '+880 1711-000101',
        district: 'Sylhet',
        role: 'citizen',
        passwordHash: hashPassword('Citizen@123'),
        createdAt: now - 7 * 24 * 60 * 60 * 1000
      },
      {
        id: 'user-authority-1',
        name: 'Sylhet Flood Control',
        email: 'authority@bartaa.gov.bd',
        phone: '+880 1711-000202',
        district: 'Sylhet',
        role: 'authority',
        passwordHash: hashPassword('Authority@123'),
        createdAt: now - 14 * 24 * 60 * 60 * 1000
      },
      {
        id: 'user-admin-1',
        name: 'Bartaa Core Admin',
        email: 'admin@bartaa.org',
        phone: '+880 1711-000303',
        district: 'Dhaka',
        role: 'admin',
        passwordHash: hashPassword('Admin@123'),
        createdAt: now - 30 * 24 * 60 * 60 * 1000
      }
    ],
    reports: [
      {
        id: 'report-1',
        uid: 'user-citizen-1',
        reporterName: 'Bishnu Roy',
        category: 'Rescue needed',
        title: 'Family stranded on rooftop near Surma embankment',
        district: 'Sylhet',
        description: 'Water entered ground floor rapidly; 4 people including 2 children waiting on roof.',
        urgent: true,
        status: 'Critical',
        authorityNote: 'Boat unit #4 dispatched from Osmani Stadium.',
        createdAt: now - 15 * 60 * 1000
      },
      {
        id: 'report-2',
        uid: 'user-citizen-1',
        reporterName: 'Bishnu Roy',
        category: 'Road blocked',
        title: 'Companiganj main road submerged',
        district: 'Sunamganj',
        description: 'Knee-deep water blocking supply vehicles near bridge.',
        urgent: false,
        status: 'Pending',
        authorityNote: '',
        createdAt: now - 60 * 60 * 1000
      },
      {
        id: 'report-3',
        uid: 'user-citizen-1',
        reporterName: 'Bishnu Roy',
        category: 'Food & water shortage',
        title: 'Food packs running low at community shelter',
        district: 'Netrokona',
        description: 'Around 45 families sheltering; dry rations needed by evening.',
        urgent: false,
        status: 'Rescue sent',
        authorityNote: 'Relief truck departed regional depot at 10:30 AM.',
        createdAt: now - 3 * 60 * 60 * 1000
      },
      {
        id: 'report-4',
        uid: 'user-citizen-1',
        reporterName: 'Bishnu Roy',
        category: 'Food & water shortage',
        title: 'Drinking water shortage — Habiganj village',
        district: 'Habiganj',
        description: 'Tube wells submerged; oral saline and bottled water requested.',
        urgent: false,
        status: 'Resolved',
        authorityNote: '200 water bottles delivered to Union Parishad point.',
        createdAt: now - 6 * 60 * 60 * 1000,
        resolvedAt: now - 2 * 60 * 60 * 1000
      }
    ],
    centers: [
      {
        id: 'center-1',
        name: 'Osmani Stadium Relief Hub',
        org: 'District Administration',
        district: 'Sylhet',
        address: 'Rikabibazar, Sylhet 3100',
        status: 'Verified',
        createdAt: now - 10 * 24 * 60 * 60 * 1000
      },
      {
        id: 'center-2',
        name: 'BDRCS Sylhet Unit',
        org: 'Bangladesh Red Crescent Society',
        district: 'Sylhet',
        address: 'Chowhatta, Sylhet',
        status: 'Verified',
        createdAt: now - 8 * 24 * 60 * 60 * 1000
      },
      {
        id: 'center-3',
        name: 'DC Office Relief Center',
        org: 'Government Relief Office',
        district: 'Sunamganj',
        address: 'Collectorate Road, Sunamganj',
        status: 'Verified',
        createdAt: now - 5 * 24 * 60 * 60 * 1000
      },
      {
        id: 'center-4',
        name: 'Companiganj Govt Primary School',
        org: 'Upazila Disaster Committee',
        district: 'Sylhet',
        address: 'Thana Bazar, Companiganj',
        status: 'Verified',
        createdAt: now - 4 * 24 * 60 * 60 * 1000
      },
      {
        id: 'center-5',
        name: 'Osmaniganj Community Shelter',
        org: 'Local Youth Aid NGO',
        district: 'Netrokona',
        address: 'Station Road, Netrokona',
        status: 'Pending',
        createdAt: now - 4 * 60 * 60 * 1000
      }
    ],
    donations: [
      {
        id: 'don-1',
        uid: 'user-citizen-1',
        donorName: 'Bishnu Roy',
        centerId: 'center-2',
        centerName: 'BDRCS Sylhet Unit',
        water: 24,
        food: 10,
        candles: 20,
        total: 24 * 20 + 10 * 60 + 20 * 15,
        createdAt: now - 20 * 60 * 60 * 1000
      },
      {
        id: 'don-2',
        uid: 'user-citizen-1',
        donorName: 'Bishnu Roy',
        centerId: 'center-3',
        centerName: 'DC Office Relief Center',
        water: 15,
        food: 6,
        candles: 10,
        total: 15 * 20 + 6 * 60 + 10 * 15,
        createdAt: now - 5 * 60 * 60 * 1000
      }
    ],
    qa: [
      {
        id: 'qa-1',
        question: 'What is the flood situation in Sylhet?',
        keyword: 'sylhet, flood, level, update, situation',
        answer: 'Sylhet Surma river is 2.3m above danger level. Verified centers at Osmani Stadium and BDRCS Sylhet are open 24/7 for shelter and supplies.',
        status: 'Active',
        updatedAt: now - 60 * 60 * 1000
      },
      {
        id: 'qa-2',
        question: 'Where can I donate?',
        keyword: 'donate, donation, water, food, candle, contribute, bKash',
        answer: 'You can pledge water, food packs, and candles to any verified relief center using the Donate tab in the bottom navigation.',
        status: 'Active',
        updatedAt: now - 3 * 60 * 60 * 1000
      },
      {
        id: 'qa-3',
        question: 'How do I report a flood issue?',
        keyword: 'report, issue, rescue, emergency, help, urgent',
        answer: 'Tap "Report" in the bottom navigation, choose a category and district, describe the situation, and check Urgent for life-threatening emergencies. For immediate danger, also dial 999.',
        status: 'Active',
        updatedAt: now - 4 * 60 * 60 * 1000
      },
      {
        id: 'qa-4',
        question: 'Which relief centers are active?',
        keyword: 'relief, center, centers, shelter, shelters, active, open',
        answer: 'Verified centers are listed in the Centers tab — including Osmani Stadium Relief Hub (Sylhet), BDRCS Sylhet Unit, and DC Office Relief Center (Sunamganj).',
        status: 'Active',
        updatedAt: now - 2 * 60 * 60 * 1000
      },
      {
        id: 'qa-5',
        question: 'Sunamganj evacuation routes',
        keyword: 'sunamganj, route, evacuation, road',
        answer: 'Primary evacuation route via Sylhet-Sunamganj highway; boats stationed at Jagannathpur ghat.',
        status: 'Outdated',
        updatedAt: now - 5 * 60 * 60 * 1000
      }
    ]
  };
}

function loadDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.reports)) {
      throw new Error('Invalid DB structure');
    }
    return parsed;
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
}

let db = loadDb();

function saveDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2));
  fs.renameSync(tempFile, DB_FILE);
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function formatAge(timestamp) {
  const minutes = Math.max(1, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

// ── Users ────────────────────────────────────────────────
function getUserById(id) {
  return db.users.find(u => u.id === id) || null;
}

function getUserByEmail(email) {
  if (typeof email !== 'string') return null;
  const normalized = email.trim().toLowerCase();
  return db.users.find(u => u.email.toLowerCase() === normalized) || null;
}

function createUser({ name, email, phone = '', district = '', role = 'citizen', password }) {
  const user = {
    id: makeId('user'),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    district: district.trim(),
    role,
    passwordHash: hashPassword(password),
    createdAt: Date.now()
  };
  db.users.push(user);
  saveDb();
  return user;
}

function updateUser(id, updates) {
  const user = getUserById(id);
  if (!user) return null;
  if (typeof updates.name === 'string' && updates.name.trim()) user.name = updates.name.trim();
  if (typeof updates.phone === 'string') user.phone = updates.phone.trim();
  if (typeof updates.district === 'string' && updates.district.trim()) user.district = updates.district.trim();
  if (typeof updates.password === 'string' && updates.password.length >= 6) {
    user.passwordHash = hashPassword(updates.password);
  }
  saveDb();
  return user;
}

// ── Reports ──────────────────────────────────────────────
function listReports({ uid = null, district = '' } = {}) {
  let items = [...db.reports];
  if (uid) items = items.filter(r => r.uid === uid);
  if (district) items = items.filter(r => r.district.toLowerCase() === district.toLowerCase());
  items.sort((a, b) => b.createdAt - a.createdAt);
  return items.map(r => ({
    ...r,
    reportedLabel: formatAge(r.createdAt)
  }));
}

function createReport({ uid, reporterName, category, title, district, description = '', urgent = false }) {
  const report = {
    id: makeId('report'),
    uid,
    reporterName,
    category: category.trim(),
    title: title.trim(),
    district: district.trim(),
    description: description.trim(),
    urgent: Boolean(urgent),
    status: urgent ? 'Critical' : 'Pending',
    authorityNote: '',
    createdAt: Date.now()
  };
  db.reports.unshift(report);
  saveDb();
  return { ...report, reportedLabel: formatAge(report.createdAt) };
}

function updateReportStatus(id, status) {
  const report = db.reports.find(r => r.id === id);
  if (!report) return null;
  report.status = status;
  if (status === 'Resolved') {
    report.resolvedAt = Date.now();
  } else {
    delete report.resolvedAt;
  }
  saveDb();
  return { ...report, reportedLabel: formatAge(report.createdAt) };
}

function updateReportNote(id, authorityNote) {
  const report = db.reports.find(r => r.id === id);
  if (!report) return null;
  report.authorityNote = authorityNote.trim();
  saveDb();
  return { ...report, reportedLabel: formatAge(report.createdAt) };
}

function getAuthorityStats() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startTs = startOfToday.getTime();

  return {
    activeReports: db.reports.filter(r => r.status !== 'Resolved').length,
    criticalReports: db.reports.filter(r => r.status === 'Critical').length,
    resolvedToday: db.reports.filter(r => r.resolvedAt && r.resolvedAt >= startTs).length,
    rescueSent: db.reports.filter(r => r.status === 'Rescue sent').length,
    reliefCenters: db.centers.filter(c => c.status === 'Verified').length
  };
}

// ── Relief Centers ───────────────────────────────────────
function listCenters({ status = '', district = '' } = {}) {
  let items = [...db.centers];
  if (status) items = items.filter(c => c.status === status);
  if (district) items = items.filter(c => c.district.toLowerCase() === district.toLowerCase());
  items.sort((a, b) => b.createdAt - a.createdAt);
  return items;
}

function getCenterById(id) {
  return db.centers.find(c => c.id === id) || null;
}

function createCenter({ name, org, district, address, status = 'Pending' }) {
  const center = {
    id: makeId('center'),
    name: name.trim(),
    org: org.trim(),
    district: district.trim(),
    address: address.trim(),
    status,
    createdAt: Date.now()
  };
  db.centers.unshift(center);
  saveDb();
  return center;
}

function updateCenter(id, updates) {
  const center = getCenterById(id);
  if (!center) return null;
  if (typeof updates.name === 'string' && updates.name.trim()) center.name = updates.name.trim();
  if (typeof updates.org === 'string' && updates.org.trim()) center.org = updates.org.trim();
  if (typeof updates.district === 'string' && updates.district.trim()) center.district = updates.district.trim();
  if (typeof updates.address === 'string' && updates.address.trim()) center.address = updates.address.trim();
  if (['Verified', 'Pending', 'Rejected'].includes(updates.status)) center.status = updates.status;
  saveDb();
  return center;
}

function deleteCenter(id) {
  const idx = db.centers.findIndex(c => c.id === id);
  if (idx === -1) return false;
  db.centers.splice(idx, 1);
  saveDb();
  return true;
}

// ── Donations ────────────────────────────────────────────
function listDonations({ uid = null } = {}) {
  let items = [...db.donations];
  if (uid) items = items.filter(d => d.uid === uid);
  items.sort((a, b) => b.createdAt - a.createdAt);
  return items.map(d => ({ ...d, createdLabel: formatAge(d.createdAt) }));
}

function createDonation({ uid, donorName, centerId = '', centerName = '', water = 0, food = 0, candles = 0 }) {
  const w = Math.max(0, Math.floor(Number(water) || 0));
  const f = Math.max(0, Math.floor(Number(food) || 0));
  const c = Math.max(0, Math.floor(Number(candles) || 0));
  const total = w * DONATION_UNIT_PRICES.water + f * DONATION_UNIT_PRICES.food + c * DONATION_UNIT_PRICES.candles;

  const donation = {
    id: makeId('don'),
    uid,
    donorName,
    centerId,
    centerName: centerName || 'General Relief Pool',
    water: w,
    food: f,
    candles: c,
    total,
    createdAt: Date.now()
  };
  db.donations.unshift(donation);
  saveDb();
  return { ...donation, createdLabel: formatAge(donation.createdAt) };
}

// ── Chatbot Q&A ──────────────────────────────────────────
function listQa({ includeDisabled = true } = {}) {
  let items = [...db.qa];
  if (!includeDisabled) items = items.filter(q => q.status === 'Active');
  items.sort((a, b) => b.updatedAt - a.updatedAt);
  return items.map(q => ({ ...q, updatedLabel: formatAge(q.updatedAt) }));
}

function createQa({ question, keyword, answer, status = 'Active' }) {
  const entry = {
    id: makeId('qa'),
    question: question.trim(),
    keyword: keyword.trim(),
    answer: answer.trim(),
    status,
    updatedAt: Date.now()
  };
  db.qa.unshift(entry);
  saveDb();
  return { ...entry, updatedLabel: formatAge(entry.updatedAt) };
}

function updateQa(id, updates) {
  const entry = db.qa.find(q => q.id === id);
  if (!entry) return null;
  if (typeof updates.question === 'string' && updates.question.trim()) entry.question = updates.question.trim();
  if (typeof updates.keyword === 'string' && updates.keyword.trim()) entry.keyword = updates.keyword.trim();
  if (typeof updates.answer === 'string' && updates.answer.trim()) entry.answer = updates.answer.trim();
  if (['Active', 'Outdated', 'Disabled'].includes(updates.status)) entry.status = updates.status;
  entry.updatedAt = Date.now();
  saveDb();
  return { ...entry, updatedLabel: formatAge(entry.updatedAt) };
}

/**
 * Match a citizen query against active Q&A entries in the store.
 * Falls back to verified relief center directory lookup if asking about a district.
 */
function answerChatQuery(message) {
  const query = (message || '').trim().toLowerCase();
  if (!query) {
    return 'Please type a question about flood status, relief centers, reporting, or donations.';
  }

  const activeEntries = db.qa.filter(q => q.status === 'Active');
  let bestEntry = null;
  let bestScore = 0;

  for (const entry of activeEntries) {
    const keywords = entry.keyword
      .toLowerCase()
      .split(',')
      .map(k => k.trim())
      .filter(Boolean);
    const questionWords = entry.question
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3);

    let score = 0;
    for (const kw of keywords) {
      if (query.includes(kw)) score += 3;
    }
    for (const word of questionWords) {
      if (query.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore > 0) {
    return bestEntry.answer;
  }

  const verifiedCenters = db.centers.filter(c => c.status === 'Verified');
  const matchedDistrictCenters = verifiedCenters.filter(c => query.includes(c.district.toLowerCase()));
  if (matchedDistrictCenters.length > 0) {
    const list = matchedDistrictCenters.map(c => `${c.name} (${c.org}, ${c.address})`).join('; ');
    return `Verified relief centers in that district: ${list}.`;
  }

  return 'I did not find a specific Q&A match. You can browse verified centers in the Centers tab, submit an issue via Report, or dial 999 for immediate rescue.';
}

// ── Admin Analytics ──────────────────────────────────────
function getAdminAnalytics() {
  const totalWater = db.donations.reduce((sum, d) => sum + d.water, 0);
  const totalFood = db.donations.reduce((sum, d) => sum + d.food, 0);
  const totalCandles = db.donations.reduce((sum, d) => sum + d.candles, 0);
  const totalBdt = db.donations.reduce((sum, d) => sum + d.total, 0);

  const totalReports = db.reports.length;
  const resolvedReports = db.reports.filter(r => r.status === 'Resolved').length;
  const criticalReports = db.reports.filter(r => r.status === 'Critical').length;
  const inProgressReports = db.reports.filter(r => r.status === 'Pending' || r.status === 'Rescue sent').length;

  return {
    donations: {
      count: db.donations.length,
      water: totalWater,
      food: totalFood,
      candles: totalCandles,
      totalBdt
    },
    reports: {
      total: totalReports,
      resolved: resolvedReports,
      critical: criticalReports,
      inProgress: inProgressReports
    },
    centers: {
      verified: db.centers.filter(c => c.status === 'Verified').length,
      pending: db.centers.filter(c => c.status === 'Pending').length,
      rejected: db.centers.filter(c => c.status === 'Rejected').length
    }
  };
}

module.exports = {
  BANGLADESH_DISTRICTS,
  REPORT_CATEGORIES,
  DONATION_UNIT_PRICES,
  getUserById,
  getUserByEmail,
  createUser,
  updateUser,
  listReports,
  createReport,
  updateReportStatus,
  updateReportNote,
  getAuthorityStats,
  listCenters,
  getCenterById,
  createCenter,
  updateCenter,
  deleteCenter,
  listDonations,
  createDonation,
  listQa,
  createQa,
  updateQa,
  answerChatQuery,
  getAdminAnalytics
};
