// ─── server.js ────────────────────────────────────────────────────────────────
const express  = require('express');
const cors     = require('cors');
const jwt      = require('jsonwebtoken');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'rafsan-super-secret-jwt-key-2024';

// ─── Admin credentials ─────────────────────────────────────────────────────────
const ADMIN = {
  email:    'admin@rafsan.com',
  password: 'Rafsan1234',
};

// ─── Directory setup ───────────────────────────────────────────────────────────
const DIRS = {
  uploads: path.join(__dirname, 'uploads'),
  data:    path.join(__dirname, 'data'),
  public:  path.join(__dirname, 'public'),
};

Object.values(DIRS).forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ─── JSON data file helpers ────────────────────────────────────────────────────
const DATA_FILES = {
  content:   path.join(DIRS.data, 'content.json'),
  settings:  path.join(DIRS.data, 'settings.json'),
  analytics: path.join(DIRS.data, 'analytics.json'),
};

const DEFAULTS = {
  content:   { type: null, url: null, filename: null, originalName: null, size: null, uploadedAt: null },
  settings:  { whatsapp_number: '' },
  analytics: { visit_logs: [], click_logs: [] },
};

function readData(key) {
  try {
    if (!fs.existsSync(DATA_FILES[key])) {
      writeData(key, DEFAULTS[key]);
      return DEFAULTS[key];
    }
    return JSON.parse(fs.readFileSync(DATA_FILES[key], 'utf8'));
  } catch {
    return DEFAULTS[key];
  }
}

function writeData(key, data) {
  fs.writeFileSync(DATA_FILES[key], JSON.stringify(data, null, 2), 'utf8');
}

// ─── Multer storage ────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIRS.uploads),
  filename:    (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `media-${Date.now()}${ext}`;
    cb(null, name);
  },
});

const ALLOWED_MIME = {
  'image/jpeg': 'image',
  'image/jpg':  'image',
  'image/png':  'image',
  'image/gif':  'image',
  'video/mp4':  'video',
};

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB hard cap
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'Unsupported file type. Use JPG, PNG, GIF, or MP4.'));
    }
  },
});

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(DIRS.uploads));
app.use(express.static(DIRS.public));

// ─── JWT auth middleware ───────────────────────────────────────────────────────
function authRequired(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// ─── POST /api/login ───────────────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required' });

  if (email !== ADMIN.email || password !== ADMIN.password)
    return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, expiresIn: '24h' });
});

// ─── GET /api/content ─────────────────────────────────────────────────────────
app.get('/api/content', (req, res) => {
  const content = readData('content');
  if (!content.type) return res.json({ type: null, url: null });
  res.json({
    type:         content.type,
    url:          content.url,
    originalName: content.originalName,
    size:         content.size,
    uploadedAt:   content.uploadedAt,
  });
});

// ─── POST /api/content/upload ─────────────────────────────────────────────────
app.post('/api/content/upload', authRequired, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE')
        return res.status(413).json({ error: 'File exceeds 10 MB limit' });
      return res.status(400).json({ error: err.message || 'Upload error' });
    }
    if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
    if (!req.file) return res.status(400).json({ error: 'No file received' });

    const file     = req.file;
    const fileType = ALLOWED_MIME[file.mimetype];
    const fileUrl  = `/uploads/${file.filename}`;

    // Delete old file if present
    const old = readData('content');
    if (old.filename) {
      const oldPath = path.join(DIRS.uploads, old.filename);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    // Image size check (for images: validate 5 MB soft warning)
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

    const contentData = {
      type:         fileType,
      url:          fileUrl,
      filename:     file.filename,
      originalName: file.originalname,
      size:         file.size,
      sizeMB:       parseFloat(sizeMB),
      mimeType:     file.mimetype,
      uploadedAt:   new Date().toISOString(),
    };

    writeData('content', contentData);

    res.json({
      success: true,
      message: 'File uploaded successfully',
      content: {
        type:         fileType,
        url:          fileUrl,
        originalName: file.originalname,
        sizeMB:       parseFloat(sizeMB),
        uploadedAt:   contentData.uploadedAt,
        frameNote:    'Recommended: 1080×1920px (9:16 ratio) for best results',
      },
    });
  });
});

// ─── DELETE /api/content ──────────────────────────────────────────────────────
app.delete('/api/content', authRequired, (req, res) => {
  const content = readData('content');
  if (!content.filename) return res.status(404).json({ error: 'No content to delete' });

  const filePath = path.join(DIRS.uploads, content.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  writeData('content', DEFAULTS.content);
  res.json({ success: true, message: 'Content deleted' });
});

// ─── GET /api/settings ────────────────────────────────────────────────────────
app.get('/api/settings', (req, res) => {
  res.json(readData('settings'));
});

// ─── PUT /api/settings ────────────────────────────────────────────────────────
app.put('/api/settings', authRequired, (req, res) => {
  const { whatsapp_number } = req.body || {};
  if (!whatsapp_number && whatsapp_number !== '')
    return res.status(400).json({ error: 'whatsapp_number is required' });

  const cleaned = String(whatsapp_number).replace(/[^\d+]/g, '');
  writeData('settings', { whatsapp_number: cleaned });
  res.json({ success: true, whatsapp_number: cleaned });
});

// ─── POST /api/analytics/visit ────────────────────────────────────────────────
app.post('/api/analytics/visit', (req, res) => {
  const analytics = readData('analytics');
  analytics.visit_logs.push({
    ts:        new Date().toISOString(),
    ip:        req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown',
    userAgent: req.headers['user-agent'] || '',
  });
  writeData('analytics', analytics);
  res.json({ success: true });
});

// ─── POST /api/analytics/click ────────────────────────────────────────────────
app.post('/api/analytics/click', (req, res) => {
  const analytics = readData('analytics');
  analytics.click_logs.push({
    ts:        new Date().toISOString(),
    ip:        req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown',
    userAgent: req.headers['user-agent'] || '',
  });
  writeData('analytics', analytics);
  res.json({ success: true });
});

// ─── GET /api/analytics ───────────────────────────────────────────────────────
app.get('/api/analytics', authRequired, (req, res) => {
  const analytics     = readData('analytics');
  const total_visits  = analytics.visit_logs.length;
  const total_clicks  = analytics.click_logs.length;
  const ctr           = total_visits > 0
    ? ((total_clicks / total_visits) * 100).toFixed(2)
    : '0.00';

  res.json({
    total_visits,
    total_clicks,
    ctr: parseFloat(ctr),
    visit_logs: analytics.visit_logs.slice(-100).reverse(),
    click_logs: analytics.click_logs.slice(-100).reverse(),
  });
});

// ─── Admin dashboard route ─────────────────────────────────────────────────────
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(DIRS.public, 'admin.html'));
});

// ─── WhatsApp direct redirect route (/go) ─────────────────────────────────────
app.get('/go', (_req, res) => {
  res.sendFile(path.join(DIRS.public, 'redirect.html'));
});

// ─── 404 fallback ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  // Serve landing page for all other routes
  const landingPage = path.join(DIRS.public, 'index.html');
  if (fs.existsSync(landingPage)) {
    res.sendFile(landingPage);
  } else {
    res.status(404).send('Not found');
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log(`📊 Admin dashboard: http://localhost:${PORT}/admin`);
  console.log(`🌐 Landing page:    http://localhost:${PORT}/`);
  console.log(`\n🔑 Admin credentials:`);
  console.log(`   Email:    ${ADMIN.email}`);
  console.log(`   Password: ${ADMIN.password}\n`);
});
