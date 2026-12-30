const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = 5000;
const ADMIN_PIN = process.env.ADMIN_PIN || '121212'; // ketik disinni untuk ganti pin admin
const DATA_FILE = path.join(__dirname, 'frames.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads', 'frames');

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:4200'],
  allowedHeaders: ['Content-Type', 'x-admin-pin'],
}));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`),
});
const upload = multer({ storage });

const readFrames = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
const saveFrames = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// Middleware pengaman khusus route admin
function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (!pin || pin !== ADMIN_PIN) {
    return res.status(401).json({ message: 'PIN admin salah atau belum login.' });
  }
  next();
}

// Endpoint verifikasi PIN dari halaman /admin
app.post('/api/admin/login', (req, res) => {
  const { pin } = req.body || {};
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ message: 'PIN salah. Silakan coba lagi.' });
  }
  res.json({ ok: true });
});

// Publik: dipakai halaman Photobooth
app.get('/api/frames', (req, res) => {
  const frames = readFrames();
  const layout = Number(req.query.layout);
  res.json(layout ? frames.filter((f) => f.layout === layout) : frames);
});

// Khusus Admin (wajib kirim header x-admin-pin)
app.post('/api/frames', requireAdmin, upload.single('image'), (req, res) => {
  const frames = readFrames();
  const { key, label, layout, type, bg, photoBorderRadius, padding, gap, photoAreas } = req.body;

  const newFrame = {
    key: key || `frame-${Date.now()}`,
    label,
    layout: Number(layout),
    type: type || (req.file ? 'image' : 'solid'),
    photoBorderRadius: Number(photoBorderRadius) || 12,
  };

  if (newFrame.type === 'solid') {
    newFrame.bg = bg || '#ffffff';
    newFrame.padding = Number(padding) || 18;
    newFrame.gap = Number(gap) || 10;
  } else if (req.file) {
    newFrame.src = `/uploads/frames/${req.file.filename}`;
    newFrame.photoAreas = photoAreas ? JSON.parse(photoAreas) : [];
  }

  frames.push(newFrame);
  saveFrames(frames);
  res.status(201).json(newFrame);
});

// Khusus Admin (wajib kirim header x-admin-pin)
app.delete('/api/frames/:key', requireAdmin, (req, res) => {
  const frames = readFrames();
  const next = frames.filter((f) => f.key !== req.params.key);
  if (next.length === frames.length) {
    return res.status(404).json({ message: 'Frame tidak ditemukan' });
  }
  saveFrames(next);
  res.json({ message: 'Frame dihapus' });
});

app.listen(PORT, () => console.log(`Express API jalan di http://localhost:${PORT}`));
