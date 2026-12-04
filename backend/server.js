import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-vitals-session-secret-change-me';
const COOKIE_NAME = 'vitals_session';
const IS_PROD = process.env.NODE_ENV === 'production';

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  'https://vitals-tracker-sedinam.netlify.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (like curl/health checks) or allowlisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true
  })
);

app.use(express.json());

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/vitals',
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function initDb() {
  const schemaPath = path.join(__dirname, 'schema.pg.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);

  const defaultUser = process.env.DEMO_USER || 'clinician';
  const defaultPass = process.env.DEMO_PASS || 'vitals123';
  const existingUser = await pool.query(
    'SELECT id FROM users WHERE username = $1',
    [defaultUser]
  );

  if (existingUser.rowCount === 0) {
    const { salt, hash } = hashPassword(defaultPass);
    await pool.query(
      'INSERT INTO users (username, password_hash, salt) VALUES ($1, $2, $3)',
      [defaultUser, hash, salt]
    );
  }
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const actualHash = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualHash.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualHash, expectedBuf);
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  return header.split(';').reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    acc[key] = val;
    return acc;
  }, {});
}

function setSessionCookie(res, username) {
  const token = signToken({
    sub: username,
    exp: Date.now() + 1000 * 60 * 60 * 12
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: IS_PROD ? 'none' : 'lax',
    secure: IS_PROD,
    path: '/',
    maxAge: 1000 * 60 * 60 * 12
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: IS_PROD ? 'none' : 'lax',
    secure: IS_PROD,
    path: '/'
  });
}

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const result = await pool.query(
      'SELECT id, username, password_hash, salt FROM users WHERE username = $1',
      [username.trim()]
    );
    const user = result.rows[0];

    if (!user || !verifyPassword(password, user.salt, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    setSessionCookie(res, user.username);
    return res.json({ user: { username: user.username } });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const cookies = parseCookies(req);
  const session = verifyToken(cookies[COOKIE_NAME]);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.json({ user: { username: session.sub } });
});

function requireAuth(req, res, next) {
  const cookies = parseCookies(req);
  const session = verifyToken(cookies[COOKIE_NAME]);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.user = { username: session.sub };
  return next();
}

app.use('/api', requireAuth);

app.get('/api/patients', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.name,
        p.birth_year,
        p.condition,
        COUNT(r.id)::int AS reading_count,
        MAX(r.recorded_at) AS latest_reading_at
      FROM patients p
      LEFT JOIN readings r ON r.patient = p.id
      GROUP BY p.id, p.name, p.birth_year, p.condition
      ORDER BY p.id ASC
    `);
    return res.json(result.rows);
  } catch (err) {
    console.error('GET /api/patients error:', err);
    return res.status(500).json({ error: 'Failed to load patients.' });
  }
});

app.get('/api/patients/:id/readings', async (req, res) => {
  try {
    const patientId = Number(req.params.id);
    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({ error: 'Invalid patient ID.' });
    }

    const patientRes = await pool.query('SELECT id FROM patients WHERE id = $1', [patientId]);
    if (patientRes.rowCount === 0) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const result = await pool.query(
      `
      SELECT id, patient, systolic, diastolic, heart_rate, glucose_mg_dl, note, recorded_at
      FROM readings
      WHERE patient = $1
      ORDER BY recorded_at DESC, id DESC
      `,
      [patientId]
    );

    return res.json(result.rows);
  } catch (err) {
    console.error('GET /api/patients/:id/readings error:', err);
    return res.status(500).json({ error: 'Failed to load readings.' });
  }
});

app.post('/api/patients/:id/readings', async (req, res) => {
  try {
    const patientId = Number(req.params.id);
    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({ error: 'Invalid patient ID.' });
    }

    const patientRes = await pool.query('SELECT id FROM patients WHERE id = $1', [patientId]);
    if (patientRes.rowCount === 0) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const { systolic, diastolic, heart_rate, glucose_mg_dl, note } = req.body || {};

    if (!Number.isInteger(systolic) || systolic < 50 || systolic > 280) {
      return res.status(400).json({ error: 'Systolic must be an integer between 50 and 280 mmHg.' });
    }
    if (!Number.isInteger(diastolic) || diastolic < 30 || diastolic > 180) {
      return res.status(400).json({ error: 'Diastolic must be an integer between 30 and 180 mmHg.' });
    }
    if (!Number.isInteger(heart_rate) || heart_rate < 20 || heart_rate > 260) {
      return res.status(400).json({ error: 'Heart rate must be an integer between 20 and 260 bpm.' });
    }

    let glucose = null;
    if (glucose_mg_dl !== undefined && glucose_mg_dl !== null && glucose_mg_dl !== '') {
      const parsedGlucose = Number(glucose_mg_dl);
      if (!Number.isFinite(parsedGlucose) || parsedGlucose < 20 || parsedGlucose > 700) {
        return res.status(400).json({ error: 'Glucose must be between 20 and 700 mg/dL.' });
      }
      glucose = Math.round(parsedGlucose * 10) / 10;
    }

    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 500) : '';
    const recordedAt = new Date().toISOString();

    const insertRes = await pool.query(
      `
      INSERT INTO readings (patient, systolic, diastolic, heart_rate, glucose_mg_dl, note, recorded_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, patient, systolic, diastolic, heart_rate, glucose_mg_dl, note, recorded_at
      `,
      [patientId, systolic, diastolic, heart_rate, glucose, cleanNote, recordedAt]
    );

    return res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    console.error('POST /api/patients/:id/readings error:', err);
    return res.status(500).json({ error: 'Failed to save reading.' });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Vitals API (PostgreSQL) listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize PostgreSQL database:', err);
    process.exit(1);
  });
