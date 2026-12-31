import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  photographers as seedPhotographers,
  customers as seedCustomers,
  bookings as seedBookings,
  paymentPhases as seedPhases,
} from '../src/data/mockData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'paysnap.db');

export const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign keys
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS photographers (
      id TEXT PRIMARY KEY,
      shop_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      password TEXT NOT NULL DEFAULT 'password123',
      map_link TEXT,
      avg_price_per_day INTEGER DEFAULT 25000,
      rating REAL DEFAULT 4.8,
      review_count INTEGER DEFAULT 0,
      location_json TEXT NOT NULL,
      distance_km REAL DEFAULT 2.0,
      styles_json TEXT NOT NULL,
      portfolio_images_json TEXT NOT NULL,
      cover_image TEXT,
      profile_photo TEXT,
      packages_json TEXT NOT NULL,
      reviews_json TEXT NOT NULL,
      founding_member INTEGER DEFAULT 0,
      total_received INTEGER DEFAULT 0,
      remaining_amount INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      password TEXT NOT NULL DEFAULT 'password123',
      city TEXT DEFAULT 'Pune, Maharashtra',
      profile_photo TEXT
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      photographer_id TEXT NOT NULL,
      event_date TEXT NOT NULL,
      venue TEXT NOT NULL,
      package_id TEXT NOT NULL,
      deal_price INTEGER NOT NULL,
      booking_fee INTEGER NOT NULL DEFAULT 5000,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      booking_fee_screenshot TEXT,
      commitment_agreed INTEGER DEFAULT 1,
      reject_reason TEXT,
      cancellation_status TEXT,
      refund_amount INTEGER DEFAULT 0,
      total_photos_uploaded INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_phases (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      phase_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      paid_date TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      proof_screenshot_url TEXT,
      reject_reason TEXT,
      edit_history_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      user_id TEXT,
      user_type TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      phone_or_email TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const countPhotographers = db.prepare('SELECT COUNT(*) as cnt FROM photographers').get().cnt;
  if (countPhotographers === 0) {
    const insertPhotographer = db.prepare(`
      INSERT INTO photographers (
        id, shop_name, owner_name, email, phone, password, map_link,
        avg_price_per_day, rating, review_count, location_json, distance_km,
        styles_json, portfolio_images_json, cover_image, profile_photo,
        packages_json, reviews_json, founding_member, total_received, remaining_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of seedPhotographers) {
      insertPhotographer.run(
        p.id,
        p.shop_name,
        p.owner_name,
        p.email,
        p.phone,
        'password123',
        p.map_link || '',
        p.avg_price_per_day || 25000,
        p.rating || 4.8,
        p.review_count || 0,
        JSON.stringify(p.location || { lat: 18.5362, lng: 73.8958, area: 'Pune' }),
        p.distance_km || 2.5,
        JSON.stringify(p.styles || ['Candid']),
        JSON.stringify(p.portfolio_images || []),
        p.cover_image || '',
        p.profile_photo || '',
        JSON.stringify(p.packages || []),
        JSON.stringify(p.reviews || []),
        p.founding_member ? 1 : 0,
        p.total_received || 0,
        p.remaining_amount || 0
      );
    }
  }

  const countCustomers = db.prepare('SELECT COUNT(*) as cnt FROM customers').get().cnt;
  if (countCustomers === 0) {
    const insertCustomer = db.prepare(`
      INSERT INTO customers (id, name, email, phone, password, city, profile_photo)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const c of seedCustomers) {
      insertCustomer.run(
        c.id,
        c.name,
        c.email || '',
        c.phone || '',
        'password123',
        'Pune, Maharashtra',
        c.profile_photo || ''
      );
    }
  }

  const countBookings = db.prepare('SELECT COUNT(*) as cnt FROM bookings').get().cnt;
  if (countBookings === 0) {
    const insertBooking = db.prepare(`
      INSERT INTO bookings (
        id, customer_id, photographer_id, event_date, venue, package_id,
        deal_price, booking_fee, status, booking_fee_screenshot, commitment_agreed,
        cancellation_status, refund_amount, total_photos_uploaded, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const b of seedBookings) {
      insertBooking.run(
        b.id,
        b.customer_id,
        b.photographer_id,
        b.event_date,
        b.venue,
        b.package_id,
        b.deal_price,
        b.booking_fee || 5000,
        b.status,
        b.booking_fee_screenshot || null,
        b.commitment_agreed === false ? 0 : 1,
        b.cancellation_status || null,
        b.refund_amount || 0,
        b.total_photos_uploaded || 0,
        b.created_at
      );
    }
  }

  const countPhases = db.prepare('SELECT COUNT(*) as cnt FROM payment_phases').get().cnt;
  if (countPhases === 0) {
    const insertPhase = db.prepare(`
      INSERT INTO payment_phases (
        id, booking_id, phase_number, name, amount, due_date,
        paid_date, status, proof_screenshot_url, edit_history_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ph of seedPhases) {
      insertPhase.run(
        ph.id,
        ph.booking_id,
        ph.phase_number,
        ph.name,
        ph.amount,
        ph.due_date,
        ph.paid_date || null,
        ph.status,
        ph.proof_screenshot_url || null,
        JSON.stringify(ph.edit_history || [])
      );
    }
  }
}

// Helper mappers to keep exact JSON shape expected by frontend
export function mapPhotographer(row) {
  if (!row) return null;
  return {
    id: row.id,
    shop_name: row.shop_name,
    owner_name: row.owner_name,
    email: row.email,
    phone: row.phone,
    map_link: row.map_link,
    avg_price_per_day: row.avg_price_per_day,
    rating: row.rating,
    review_count: row.review_count,
    location: JSON.parse(row.location_json),
    distance_km: row.distance_km,
    styles: JSON.parse(row.styles_json),
    portfolio_images: JSON.parse(row.portfolio_images_json),
    cover_image: row.cover_image,
    profile_photo: row.profile_photo,
    packages: JSON.parse(row.packages_json),
    reviews: JSON.parse(row.reviews_json),
    founding_member: Boolean(row.founding_member),
    total_received: row.total_received,
    remaining_amount: row.remaining_amount,
  };
}

export function mapCustomer(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    city: row.city || 'Pune, Maharashtra',
    profile_photo: row.profile_photo,
  };
}

export function mapBooking(row) {
  if (!row) return null;
  return {
    id: row.id,
    customer_id: row.customer_id,
    photographer_id: row.photographer_id,
    event_date: row.event_date,
    venue: row.venue,
    package_id: row.package_id,
    deal_price: row.deal_price,
    booking_fee: row.booking_fee,
    status: row.status,
    booking_fee_screenshot: row.booking_fee_screenshot,
    commitment_agreed: Boolean(row.commitment_agreed),
    reject_reason: row.reject_reason || null,
    cancellation_status: row.cancellation_status,
    refund_amount: row.refund_amount,
    total_photos_uploaded: row.total_photos_uploaded,
    created_at: row.created_at,
  };
}

export function mapPhase(row) {
  if (!row) return null;
  return {
    id: row.id,
    booking_id: row.booking_id,
    phase_number: row.phase_number,
    name: row.name,
    amount: row.amount,
    due_date: row.due_date,
    paid_date: row.paid_date,
    status: row.status,
    proof_screenshot_url: row.proof_screenshot_url,
    reject_reason: row.reject_reason || null,
    edit_history: JSON.parse(row.edit_history_json || '[]'),
  };
}
