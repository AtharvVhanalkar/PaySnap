import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  db,
  initDatabase,
  mapPhotographer,
  mapCustomer,
  mapBooking,
  mapPhase,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

initDatabase();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));

// Multer storage for payment proof screenshots
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `proof_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: 'sqlite', timestamp: new Date().toISOString() });
});

// Bootstrap all app state in one request
app.get('/api/bootstrap', (_req, res) => {
  const photographers = db.prepare('SELECT * FROM photographers').all().map(mapPhotographer);
  const customers = db.prepare('SELECT * FROM customers').all().map(mapCustomer);
  const bookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all().map(mapBooking);
  const phases = db.prepare('SELECT * FROM payment_phases ORDER BY phase_number ASC').all().map(mapPhase);
  res.json({ photographers, customers, bookings, phases });
});

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  if (!stored.includes(':')) {
    // Support seeded demo accounts stored with default password
    return stored === password;
  }
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{10,15}$/;

app.post('/api/auth/customer/signin', (req, res) => {
  const { emailOrPhone, password } = req.body || {};
  const identifier = (emailOrPhone || '').trim().toLowerCase();

  let row = db
    .prepare('SELECT * FROM customers WHERE LOWER(email) = ? OR phone = ?')
    .get(identifier, (emailOrPhone || '').trim());

  if (!row) {
    return res.status(401).json({ error: 'No client account found with that email or phone.' });
  }

  if (!password || !verifyPassword(password, row.password)) {
    return res.status(401).json({ error: 'Invalid password.' });
  }

  const customer = mapCustomer(row);
  res.json({ user: { type: 'customer', id: customer.id }, customer });
});

app.post('/api/auth/customer/otp', (req, res) => {
  const { phoneOrEmail } = req.body || {};
  if (!phoneOrEmail || !phoneOrEmail.trim()) {
    return res.status(400).json({ error: 'Phone number or email is required.' });
  }
  const key = phoneOrEmail.trim().toLowerCase();
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  db.prepare(`
    INSERT INTO otp_codes (phone_or_email, code, expires_at)
    VALUES (?, ?, ?)
    ON CONFLICT(phone_or_email) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at
  `).run(key, code, expiresAt);

  // Never expose OTP in the API response
  res.json({ ok: true, message: 'Verification OTP generated.' });
});

app.post('/api/auth/customer/register', (req, res) => {
  const { fullName, email, phone, password, otp, verifiedBySupabase } = req.body || {};
  const cleanName = (fullName || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = (phone || '').trim();

  if (!cleanName || !cleanEmail || !cleanPhone) {
    return res.status(400).json({ error: 'Full name, email address, and phone number are required.' });
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!PHONE_RE.test(cleanPhone.replace(/[\s-]/g, ''))) {
    return res.status(400).json({ error: 'Please enter a valid 10-15 digit phone number.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  if (!verifiedBySupabase) {
    if (!otp) {
      return res.status(400).json({ error: 'Email OTP verification is required.' });
    }
    const otpRow = db.prepare('SELECT * FROM otp_codes WHERE phone_or_email = ?').get(cleanEmail);
    if (!otpRow || otpRow.code !== otp.trim() || otpRow.expires_at < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }
    db.prepare('DELETE FROM otp_codes WHERE phone_or_email = ?').run(cleanEmail);
  }

  const existing = db
    .prepare('SELECT * FROM customers WHERE LOWER(email) = ? OR phone = ?')
    .get(cleanEmail, cleanPhone);

  if (existing) {
    return res.status(409).json({ error: 'An account with this email or phone number already exists. Please sign in.' });
  }

  const id = 'c_' + Date.now();
  const profilePhoto = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200';
  const hashed = hashPassword(password);

  db.prepare(`
    INSERT INTO customers (id, name, email, phone, password, city, profile_photo)
    VALUES (?, ?, ?, ?, ?, 'Pune, Maharashtra', ?)
  `).run(id, cleanName, cleanEmail, cleanPhone, hashed, profilePhoto);

  const created = mapCustomer(db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
  res.status(201).json({ user: { type: 'customer', id: created.id }, customer: created });
});

app.post('/api/auth/photographer/signin', (req, res) => {
  const { emailOrPhone, password } = req.body || {};
  const identifier = (emailOrPhone || '').trim().toLowerCase();

  const row = db
    .prepare('SELECT * FROM photographers WHERE LOWER(email) = ? OR phone = ?')
    .get(identifier, (emailOrPhone || '').trim());

  if (!row) {
    return res.status(401).json({ error: 'No studio account found with that email or phone.' });
  }

  if (!password || !verifyPassword(password, row.password)) {
    return res.status(401).json({ error: 'Invalid password.' });
  }

  const photographer = mapPhotographer(row);
  res.json({ user: { type: 'photographer', id: photographer.id }, photographer });
});

app.post('/api/auth/photographer/register', (req, res) => {
  const { shopName, ownerName, mapsLink, avgPrice, phone, email, password, verifiedBySupabase } = req.body || {};
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = (phone || '').trim();

  if (!shopName || !ownerName || !cleanPhone || !cleanEmail) {
    return res.status(400).json({ error: 'Shop name, owner name, phone, and email are required.' });
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid studio email address.' });
  }
  if (!PHONE_RE.test(cleanPhone.replace(/[\s-]/g, ''))) {
    return res.status(400).json({ error: 'Please enter a valid 10-15 digit phone number.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!verifiedBySupabase) {
    return res.status(400).json({ error: 'Please verify your studio email with the OTP first.' });
  }

  const existing = db
    .prepare('SELECT * FROM photographers WHERE LOWER(email) = ? OR phone = ?')
    .get(cleanEmail, cleanPhone);
  if (existing) {
    return res.status(409).json({ error: 'A studio with this email or phone already exists.' });
  }

  const id = 'p_' + Date.now();
  const basePrice = Number(avgPrice) || 25000;
  const packages = [
    { id: `pkg_${id}_1`, name: 'Silver', price: basePrice, items: ['8 hours shoot', '500 edited photos', '1 album'] },
    { id: `pkg_${id}_2`, name: 'Gold', price: Math.round(basePrice * 1.5), items: ['12 hours shoot', '1000 edited photos', '2 albums', 'Pre-wedding shoot'] },
    { id: `pkg_${id}_3`, name: 'Platinum', price: Math.round(basePrice * 2.2), items: ['Full day shoot', '2000 edited photos', '3 albums', 'Drone + Cinematic video'] },
  ];

  db.prepare(`
    INSERT INTO photographers (
      id, shop_name, owner_name, email, phone, password, map_link,
      avg_price_per_day, rating, review_count, location_json, distance_km,
      styles_json, portfolio_images_json, cover_image, profile_photo,
      packages_json, reviews_json, founding_member, total_received, remaining_amount
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0, ?, 1.5, ?, ?, ?, ?, ?, '[]', 1, 0, 0)
  `).run(
    id,
    shopName.trim(),
    ownerName.trim(),
    cleanEmail,
    cleanPhone,
    hashPassword(password),
    mapsLink || 'https://maps.google.com/?q=Pune',
    basePrice,
    JSON.stringify({ lat: 18.5204, lng: 73.8567, area: 'Pune' }),
    JSON.stringify(['Candid', 'Cinematic']),
    JSON.stringify([
      'https://images.unsplash.com/photo-1519741497674-611481863552?w=800',
      'https://images.unsplash.com/photo-1606216794074-735e91aa2c92?w=800',
    ]),
    'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
    JSON.stringify(packages)
  );

  const photographer = mapPhotographer(db.prepare('SELECT * FROM photographers WHERE id = ?').get(id));
  res.status(201).json({ user: { type: 'photographer', id: photographer.id }, photographer });
});

app.post('/api/auth/oauth', (req, res) => {
  const { role = 'customer', email, name, avatarUrl } = req.body || {};
  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'Google account email is required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const displayName = (name || cleanEmail.split('@')[0]).trim();
  const photo =
    avatarUrl ||
    (role === 'photographer'
      ? 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200'
      : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200');

  if (role === 'photographer') {
    const existing = db
      .prepare('SELECT * FROM photographers WHERE LOWER(email) = ?')
      .get(cleanEmail);

    if (existing) {
      const photographer = mapPhotographer(existing);
      return res.json({ user: { type: 'photographer', id: photographer.id }, photographer });
    }

    const id = 'p_' + Date.now();
    const basePrice = 25000;
    const packages = [
      { id: `pkg_${id}_1`, name: 'Silver', price: basePrice, items: ['8 hours shoot', '500 edited photos', '1 album'] },
      { id: `pkg_${id}_2`, name: 'Gold', price: Math.round(basePrice * 1.5), items: ['12 hours shoot', '1000 edited photos', '2 albums', 'Pre-wedding shoot'] },
      { id: `pkg_${id}_3`, name: 'Platinum', price: Math.round(basePrice * 2.2), items: ['Full day shoot', '2000 edited photos', '3 albums', 'Drone + Cinematic video'] },
    ];

    db.prepare(`
      INSERT INTO photographers (
        id, shop_name, owner_name, email, phone, password, map_link,
        avg_price_per_day, rating, review_count, location_json, distance_km,
        styles_json, portfolio_images_json, cover_image, profile_photo,
        packages_json, reviews_json, founding_member, total_received, remaining_amount
      ) VALUES (?, ?, ?, ?, '', 'oauth_google', 'https://maps.google.com/?q=Pune', ?, 5.0, 0, ?, 1.5, ?, ?, ?, ?, ?, '[]', 1, 0, 0)
    `).run(
      id,
      `${displayName}'s Studio`,
      displayName,
      cleanEmail,
      basePrice,
      JSON.stringify({ lat: 18.5204, lng: 73.8567, area: 'Pune' }),
      JSON.stringify(['Candid', 'Cinematic']),
      JSON.stringify([
        'https://images.unsplash.com/photo-1519741497674-611481863552?w=800',
        'https://images.unsplash.com/photo-1606216794074-735e91aa2c92?w=800',
      ]),
      'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200',
      photo,
      JSON.stringify(packages)
    );

    const photographer = mapPhotographer(db.prepare('SELECT * FROM photographers WHERE id = ?').get(id));
    return res.status(201).json({ user: { type: 'photographer', id: photographer.id }, photographer });
  }

  const existingCustomer = db
    .prepare('SELECT * FROM customers WHERE LOWER(email) = ?')
    .get(cleanEmail);

  if (existingCustomer) {
    const customer = mapCustomer(existingCustomer);
    return res.json({ user: { type: 'customer', id: customer.id }, customer });
  }

  const id = 'c_' + Date.now();
  db.prepare(`
    INSERT INTO customers (id, name, email, phone, password, city, profile_photo)
    VALUES (?, ?, ?, '', 'oauth_google', 'Pune, Maharashtra', ?)
  `).run(id, displayName, cleanEmail, photo);

  const customer = mapCustomer(db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
  res.status(201).json({ user: { type: 'customer', id: customer.id }, customer });
});

// ==========================================
// CUSTOMERS & PHOTOGRAPHERS
// ==========================================

app.get('/api/photographers', (_req, res) => {
  const rows = db.prepare('SELECT * FROM photographers').all();
  res.json(rows.map(mapPhotographer));
});

app.get('/api/photographers/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM photographers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Photographer not found' });
  res.json(mapPhotographer(row));
});

app.patch('/api/customers/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Customer not found' });

  const { name, email, phone, city } = req.body || {};
  db.prepare(`
    UPDATE customers
    SET name = COALESCE(?, name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        city = COALESCE(?, city)
    WHERE id = ?
  `).run(name ?? null, email ?? null, phone ?? null, city ?? null, req.params.id);

  const updated = mapCustomer(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id));
  res.json(updated);
});

// ==========================================
// FILE UPLOAD (PAYMENT SCREENSHOTS)
// ==========================================

app.post('/api/upload', upload.single('screenshot'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No screenshot file uploaded.' });
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}`, filename: req.file.originalname });
});

// ==========================================
// BOOKINGS
// ==========================================

app.get('/api/bookings', (_req, res) => {
  const rows = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all();
  res.json(rows.map(mapBooking));
});

app.post('/api/bookings', (req, res) => {
  const { booking, phases: newPhases } = req.body || {};
  if (!booking || !booking.customer_id || !booking.photographer_id) {
    return res.status(400).json({ error: 'Invalid booking payload.' });
  }

  const bookingId = booking.id || 'b_' + Date.now();
  const createdAt = booking.created_at || new Date().toISOString().slice(0, 10);

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO bookings (
        id, customer_id, photographer_id, event_date, venue, package_id,
        deal_price, booking_fee, status, booking_fee_screenshot, commitment_agreed,
        cancellation_status, refund_amount, total_photos_uploaded, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookingId,
      booking.customer_id,
      booking.photographer_id,
      booking.event_date,
      booking.venue,
      booking.package_id,
      Number(booking.deal_price),
      Number(booking.booking_fee || 5000),
      booking.status || 'pending_approval',
      booking.booking_fee_screenshot || null,
      booking.commitment_agreed === false ? 0 : 1,
      booking.cancellation_status || null,
      Number(booking.refund_amount || 0),
      Number(booking.total_photos_uploaded || 0),
      createdAt
    );

    const insertPhase = db.prepare(`
      INSERT INTO payment_phases (
        id, booking_id, phase_number, name, amount, due_date,
        paid_date, status, proof_screenshot_url, edit_history_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < (newPhases || []).length; i++) {
      const ph = newPhases[i];
      insertPhase.run(
        ph.id || `pp_${Date.now()}_${i + 1}`,
        bookingId,
        ph.phase_number || i + 1,
        ph.name,
        Number(ph.amount),
        ph.due_date,
        ph.paid_date || null,
        ph.status || 'pending',
        ph.proof_screenshot_url || null,
        JSON.stringify(ph.edit_history || [])
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: err.message });
  }

  const createdBooking = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId));
  const createdPhases = db.prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC').all(bookingId).map(mapPhase);
  res.status(201).json({ booking: createdBooking, phases: createdPhases });
});

app.post('/api/bookings/:id/approve', (req, res) => {
  const bookingId = req.params.id;
  const bookingRow = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  if (!bookingRow) return res.status(404).json({ error: 'Booking not found' });

  const today = new Date().toISOString().slice(0, 10);

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE bookings SET status = 'active' WHERE id = ?`).run(bookingId);
    db.prepare(`
      UPDATE payment_phases SET status = 'approved', paid_date = COALESCE(paid_date, ?)
      WHERE booking_id = ? AND phase_number = 1
    `).run(today, bookingId);

    const targetPhases = db
      .prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC')
      .all(bookingId);

    if (targetPhases.length === 1) {
      const remaining = Math.max(0, bookingRow.deal_price - (targetPhases[0]?.amount || 5000));
      const p2Amount = Math.round(remaining * 0.6);
      const p3Amount = remaining - p2Amount;
      const now = Date.now();
      const p2Date = new Date(now + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const p3Date = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      const insertPhase = db.prepare(`
        INSERT INTO payment_phases (
          id, booking_id, phase_number, name, amount, due_date,
          paid_date, status, proof_screenshot_url, edit_history_json
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'pending', NULL, '[]')
      `);

      insertPhase.run(`pp_${now}_2`, bookingId, 2, 'Pre-Event Shoot Payment', p2Amount, p2Date);
      insertPhase.run(`pp_${now}_3`, bookingId, 3, 'Final Delivery & Album Release', p3Amount, p3Date);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: err.message });
  }

  const booking = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId));
  const phases = db.prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC').all(bookingId).map(mapPhase);
  res.json({ booking, phases });
});

app.post('/api/bookings/:id/reject', (req, res) => {
  const { reason } = req.body || {};
  db.prepare(`UPDATE bookings SET status = 'rejected', reject_reason = ? WHERE id = ?`)
    .run(reason || 'Rejected by studio', req.params.id);
  const booking = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  res.json({ booking });
});

app.post('/api/bookings/:id/cancel', (req, res) => {
  const bookingRow = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!bookingRow) return res.status(404).json({ error: 'Booking not found' });

  const paidRow = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_paid
    FROM payment_phases
    WHERE booking_id = ? AND status = 'approved'
  `).get(req.params.id);

  const refund = Math.max(0, (paidRow?.total_paid || 0) - bookingRow.booking_fee);

  db.prepare(`
    UPDATE bookings
    SET status = 'cancelled', cancellation_status = 'cancelled', refund_amount = ?
    WHERE id = ?
  `).run(refund, req.params.id);

  const booking = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id));
  res.json({ booking });
});

app.post('/api/bookings/:id/photos', (req, res) => {
  const count = Number(req.body?.increment || 150);
  db.prepare(`UPDATE bookings SET total_photos_uploaded = total_photos_uploaded + ? WHERE id = ?`)
    .run(count, req.params.id);
  const booking = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  res.json({ booking });
});

// ==========================================
// PAYMENT PHASES
// ==========================================

app.put('/api/bookings/:id/phases', (req, res) => {
  const bookingId = req.params.id;
  const newPhasesList = req.body?.phases || [];

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM payment_phases WHERE booking_id = ?').run(bookingId);

    const insertPhase = db.prepare(`
      INSERT INTO payment_phases (
        id, booking_id, phase_number, name, amount, due_date,
        paid_date, status, proof_screenshot_url, reject_reason, edit_history_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    newPhasesList.forEach((p, idx) => {
      insertPhase.run(
        p.id || `pp_${Date.now()}_${idx + 1}`,
        bookingId,
        idx + 1,
        p.name,
        Number(p.amount) || 0,
        p.due_date,
        p.paid_date || null,
        p.status || 'pending',
        p.proof_screenshot_url || null,
        p.reject_reason || null,
        JSON.stringify(
          p.edit_history && p.edit_history.length > 0
            ? p.edit_history
            : [{ timestamp: new Date().toISOString(), changes: 'Customized schedule' }]
        )
      );
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: err.message });
  }

  const phases = db
    .prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC')
    .all(bookingId)
    .map(mapPhase);
  res.json({ phases });
});

app.post('/api/bookings/:id/phases', (req, res) => {
  const bookingId = req.params.id;
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM payment_phases WHERE booking_id = ?').get(bookingId).cnt;
  const phaseData = req.body || {};
  const id = 'pp_' + Date.now();
  const phaseNumber = existing + 1;

  db.prepare(`
    INSERT INTO payment_phases (
      id, booking_id, phase_number, name, amount, due_date,
      paid_date, status, proof_screenshot_url, edit_history_json
    ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'pending', NULL, ?)
  `).run(
    id,
    bookingId,
    phaseNumber,
    phaseData.name || `Phase ${phaseNumber}`,
    Number(phaseData.amount) || 0,
    phaseData.due_date || new Date().toISOString().slice(0, 10),
    JSON.stringify([{ timestamp: new Date().toISOString(), changes: 'Created new milestone phase' }])
  );

  const phase = mapPhase(db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(id));
  res.status(201).json({ phase });
});

app.patch('/api/phases/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Phase not found' });

  const updates = req.body || {};
  const history = JSON.parse(existing.edit_history_json || '[]');
  history.push({ timestamp: new Date().toISOString(), changes: Object.keys(updates).join(', ') });

  db.prepare(`
    UPDATE payment_phases
    SET name = COALESCE(?, name),
        amount = COALESCE(?, amount),
        due_date = COALESCE(?, due_date),
        edit_history_json = ?
    WHERE id = ?
  `).run(
    updates.name ?? null,
    updates.amount !== undefined ? Number(updates.amount) : null,
    updates.due_date ?? null,
    JSON.stringify(history),
    req.params.id
  );

  const phase = mapPhase(db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id));
  res.json({ phase });
});

app.delete('/api/phases/:id', (req, res) => {
  const target = db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'Phase not found' });

  db.prepare('DELETE FROM payment_phases WHERE id = ?').run(req.params.id);
  const remaining = db
    .prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC')
    .all(target.booking_id);

  const updateNum = db.prepare('UPDATE payment_phases SET phase_number = ? WHERE id = ?');
  remaining.forEach((p, idx) => updateNum.run(idx + 1, p.id));

  const phases = db
    .prepare('SELECT * FROM payment_phases WHERE booking_id = ? ORDER BY phase_number ASC')
    .all(target.booking_id)
    .map(mapPhase);

  res.json({ booking_id: target.booking_id, phases });
});

app.post('/api/phases/:id/submit-proof', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const screenshotUrl =
    req.body?.proof_screenshot_url ||
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400';

  db.prepare(`
    UPDATE payment_phases
    SET status = 'submitted', proof_screenshot_url = ?, paid_date = ?
    WHERE id = ?
  `).run(screenshotUrl, today, req.params.id);

  const phase = mapPhase(db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id));
  if (!phase) return res.status(404).json({ error: 'Phase not found' });
  res.json({ phase });
});

app.post('/api/phases/:id/approve', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(`UPDATE payment_phases SET status = 'approved', paid_date = ? WHERE id = ?`)
    .run(today, req.params.id);

  const phase = mapPhase(db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id));
  if (!phase) return res.status(404).json({ error: 'Phase not found' });
  res.json({ phase });
});

app.post('/api/phases/:id/reject', (req, res) => {
  const reason = req.body?.reason || 'Rejected by photographer';
  db.prepare(`UPDATE payment_phases SET status = 'rejected', reject_reason = ? WHERE id = ?`)
    .run(reason, req.params.id);

  const phase = mapPhase(db.prepare('SELECT * FROM payment_phases WHERE id = ?').get(req.params.id));
  if (!phase) return res.status(404).json({ error: 'Phase not found' });
  res.json({ phase });
});

// ==========================================
// SUPPORT / DEVELOPER TICKETS
// ==========================================

app.get('/api/support/tickets', (_req, res) => {
  const tickets = db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC').all();
  res.json(tickets);
});

app.post('/api/support/tickets', (req, res) => {
  const { name, email, category, message, userId, userType } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  const id = 'DEV-' + Math.floor(100000 + Math.random() * 900000);
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO support_tickets (id, name, email, category, message, user_id, user_type, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(id, name.trim(), email.trim(), category || 'General', message.trim(), userId || null, userType || null, createdAt);

  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(id);
  res.status(201).json({ ticket });
});

app.listen(PORT, () => {
  console.log(`PaySnap API server running at http://localhost:${PORT}`);
});
