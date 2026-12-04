import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;

const app = express();
const PORT = process.env.PORT || 3001;
const TOKEN_SECRET = process.env.SESSION_SECRET || 'dev-only-change-in-production';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const CLINICIAN_USER = process.env.CLINICIAN_USER || 'clinician';
const CLINICIAN_PASS = process.env.CLINICIAN_PASS || 'vitals123';

const ALLOWED_ORIGINS = [
  'https://vitals-tracker-sedinam.netlify.app',
  'http://localhost:5173',
  'http://localhost:4173'
];

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.NODE_ENV === 'production' ||
        process.env.DATABASE_URL.includes('render.com')
          ? { rejectUnauthorized: false }
          : false
    })
  : null;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin) || origin.endsWith('.netlify.app')) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.user = { username: decoded.sub, role: decoded.role || 'clinician' };
  return next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username !== CLINICIAN_USER || password !== CLINICIAN_PASS) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const user = { username: CLINICIAN_USER, role: 'clinician' };
  const token = signToken({
    sub: user.username,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS
  });

  return res.json({ user, token });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

app.post('/api/auth/logout', (_req, res) => {
  return res.json({ ok: true });
});

app.get('/api/patients', requireAuth, async (_req, res) => {
  if (!pool) {
    return res.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  try {
    const { rows } = await pool.query(`
      SELECT
        p.id,
        p.name,
        p.birth_year,
        p.condition,
        COUNT(r.id)::int AS reading_count
      FROM patients p
      LEFT JOIN readings r ON r.patient = p.id
      GROUP BY p.id
      ORDER BY p.id ASC
    `);
    return res.json(rows);
  } catch (err) {
    console.error('GET /api/patients error:', err);
    return res.status(500).json({ error: 'Failed to load patients.' });
  }
});

app.get('/api/patients/:id/readings', requireAuth, async (req, res) => {
  if (!pool) {
    return res.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const patientId = Number(req.params.id);
  if (!Number.isInteger(patientId) || patientId <= 0) {
    return res.status(400).json({ error: 'Invalid patient ID.' });
  }

  try {
    const { rows } = await pool.query(
      `
      SELECT
        id,
        patient AS patient_id,
        systolic,
        diastolic,
        heart_rate,
        glucose_mg_dl,
        note,
        recorded_at
      FROM readings
      WHERE patient = $1
      ORDER BY recorded_at DESC, id DESC
      `,
      [patientId]
    );
    return res.json(rows);
  } catch (err) {
    console.error('GET /api/patients/:id/readings error:', err);
    return res.status(500).json({ error: 'Failed to load readings.' });
  }
});

app.post('/api/patients/:id/readings', requireAuth, async (req, res) => {
  if (!pool) {
    return res.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const patientId = Number(req.params.id);
  if (!Number.isInteger(patientId) || patientId <= 0) {
    return res.status(400).json({ error: 'Invalid patient ID.' });
  }

  const { systolic, diastolic, heart_rate, glucose_mg_dl, note } = req.body || {};
  const sysNum = Number(systolic);
  const diaNum = Number(diastolic);
  const hrNum = Number(heart_rate);
  const glucNum =
    glucose_mg_dl === null || glucose_mg_dl === undefined || glucose_mg_dl === ''
      ? null
      : Number(glucose_mg_dl);

  if (!Number.isFinite(sysNum) || !Number.isFinite(diaNum) || !Number.isFinite(hrNum)) {
    return res.status(400).json({ error: 'Systolic, diastolic, and heart rate are required.' });
  }
  if (sysNum < 50 || sysNum > 280 || diaNum < 30 || diaNum > 180 || hrNum < 20 || hrNum > 260) {
    return res.status(400).json({ error: 'Vitals values are outside valid range.' });
  }
  if (glucNum !== null && (!Number.isFinite(glucNum) || glucNum < 20 || glucNum > 700)) {
    return res.status(400).json({ error: 'Glucose must be between 20 and 700 mg/dL.' });
  }

  const cleanNote = note ? String(note).slice(0, 500) : '';
  const recordedAt = new Date().toISOString();

  try {
    const { rows } = await pool.query(
      `
      INSERT INTO readings (patient, systolic, diastolic, heart_rate, glucose_mg_dl, note, recorded_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        patient AS patient_id,
        systolic,
        diastolic,
        heart_rate,
        glucose_mg_dl,
        note,
        recorded_at
      `,
      [patientId, sysNum, diaNum, hrNum, glucNum, cleanNote, recordedAt]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    console.error('POST /api/patients/:id/readings error:', err);
    return res.status(500).json({
      error: err?.message ? `Failed to save reading: ${err.message}` : 'Failed to save reading.',
      code: err?.code || null
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
