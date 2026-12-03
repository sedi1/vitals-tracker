PRAGMA foreign_keys = OFF;
DROP TABLE IF EXISTS readings;
DROP TABLE IF EXISTS patients;
PRAGMA foreign_keys = ON;

CREATE TABLE patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  birth_year INTEGER NOT NULL CHECK (birth_year BETWEEN 1900 AND 2026),
  condition TEXT NOT NULL CHECK (length(trim(condition)) > 0)
);

CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  recorded_at TEXT NOT NULL CHECK (length(trim(recorded_at)) >= 10),
  systolic INTEGER NOT NULL CHECK (systolic BETWEEN 50 AND 280),
  diastolic INTEGER NOT NULL CHECK (diastolic BETWEEN 30 AND 180),
  heart_rate INTEGER NOT NULL CHECK (heart_rate BETWEEN 20 AND 260),
  glucose_mg_dl REAL CHECK (glucose_mg_dl IS NULL OR (glucose_mg_dl BETWEEN 20.0 AND 700.0)),
  note TEXT NOT NULL DEFAULT ''
);

CREATE INDEX idx_readings_patient ON readings (patient);
CREATE INDEX idx_readings_recorded_at ON readings (recorded_at DESC);

-- Seed 6 fictional patients (synthetic data only)
INSERT INTO patients (name, birth_year, condition) VALUES
  ('Elena Vance', 1978, 'Hypertension (synthetic)'),
  ('Marcus Sterling', 1985, 'Baseline monitoring (synthetic)'),
  ('Priya Nair', 1966, 'Prediabetes & elevated BP (synthetic)'),
  ('Devon Brooks', 1992, 'Athletic baseline (synthetic)'),
  ('Clara Lindqvist', 1959, 'Post-rest tracking (synthetic)'),
  ('Mateo Alvarez', 1974, 'Glycemic check (synthetic)');

-- Patient 1: Elena Vance (8 readings, includes elevated/abnormal BP)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (1, '2026-11-24T08:15:00.000Z', 138, 86, 72, 98.0, 'Morning fasting check'),
  (1, '2026-11-25T08:20:00.000Z', 146, 92, 76, 102.0, 'Elevated systolic reading'),
  (1, '2026-11-25T19:00:00.000Z', 134, 84, 70, NULL, 'Evening calm'),
  (1, '2026-11-26T08:10:00.000Z', 129, 81, 68, 95.0, 'Morning baseline'),
  (1, '2026-11-27T14:30:00.000Z', 152, 96, 82, 108.0, 'Afternoon high BP spike'),
  (1, '2026-11-28T09:00:00.000Z', 131, 83, 69, 97.0, 'Weekend morning'),
  (1, '2026-11-29T18:45:00.000Z', 127, 80, 67, NULL, 'Evening after walk'),
  (1, '2026-11-30T08:05:00.000Z', 135, 85, 71, 99.0, 'Recent morning check');

-- Patient 2: Marcus Sterling (8 readings, mostly normal baseline)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (2, '2026-11-24T07:45:00.000Z', 118, 76, 64, 88.0, 'Morning baseline'),
  (2, '2026-11-25T07:50:00.000Z', 120, 77, 66, 91.0, 'Morning check'),
  (2, '2026-11-25T20:10:00.000Z', 116, 74, 62, NULL, 'Evening rest'),
  (2, '2026-11-26T08:00:00.000Z', 122, 78, 67, 89.0, 'Weekday start'),
  (2, '2026-11-27T13:15:00.000Z', 119, 75, 65, 92.0, 'Midday reading'),
  (2, '2026-11-28T10:30:00.000Z', 115, 72, 61, 86.0, 'Saturday check'),
  (2, '2026-11-29T19:20:00.000Z', 121, 78, 68, NULL, 'Evening check'),
  (2, '2026-11-30T07:40:00.000Z', 117, 75, 63, 90.0, 'Latest morning reading');

-- Patient 3: Priya Nair (8 readings, includes elevated glucose and high BP)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (3, '2026-11-24T08:30:00.000Z', 132, 82, 78, 114.0, 'Fasting morning check'),
  (3, '2026-11-25T09:15:00.000Z', 144, 89, 84, 158.0, 'Elevated glucose & BP'),
  (3, '2026-11-25T21:00:00.000Z', 128, 80, 74, NULL, 'Night reading'),
  (3, '2026-11-26T08:25:00.000Z', 130, 81, 76, 112.0, 'Morning check'),
  (3, '2026-11-27T16:00:00.000Z', 136, 85, 80, 126.0, 'Late afternoon check'),
  (3, '2026-11-28T09:40:00.000Z', 126, 79, 73, 106.0, 'Weekend baseline'),
  (3, '2026-11-29T17:30:00.000Z', 131, 82, 77, NULL, 'Evening check'),
  (3, '2026-11-30T08:20:00.000Z', 129, 80, 75, 110.0, 'Recent morning reading');

-- Patient 4: Devon Brooks (8 readings, low resting HR athletic baseline + 1 brief HR spike)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (4, '2026-11-24T07:00:00.000Z', 114, 71, 54, 84.0, 'Early morning resting'),
  (4, '2026-11-25T07:10:00.000Z', 116, 72, 56, 87.0, 'Resting baseline'),
  (4, '2026-11-25T18:15:00.000Z', 124, 76, 118, NULL, 'Post-tempo run reading'),
  (4, '2026-11-26T07:05:00.000Z', 113, 70, 53, 85.0, 'Morning resting'),
  (4, '2026-11-27T12:00:00.000Z', 115, 72, 57, 88.0, 'Midday check'),
  (4, '2026-11-28T08:45:00.000Z', 112, 69, 52, 82.0, 'Weekend resting'),
  (4, '2026-11-29T19:00:00.000Z', 116, 73, 55, NULL, 'Evening calm'),
  (4, '2026-11-30T07:15:00.000Z', 114, 71, 54, 86.0, 'Latest morning reading');

-- Patient 5: Clara Lindqvist (8 readings, mostly steady + 1 low glucose reading)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (5, '2026-11-24T09:00:00.000Z', 125, 78, 70, 94.0, 'Morning check'),
  (5, '2026-11-25T09:05:00.000Z', 128, 80, 72, 62.0, 'Low glucose reading before meal'),
  (5, '2026-11-25T18:30:00.000Z', 123, 76, 68, NULL, 'Evening rest'),
  (5, '2026-11-26T08:50:00.000Z', 126, 79, 71, 96.0, 'Morning baseline'),
  (5, '2026-11-27T15:10:00.000Z', 130, 81, 74, 99.0, 'Afternoon check'),
  (5, '2026-11-28T09:30:00.000Z', 122, 75, 67, 92.0, 'Saturday check'),
  (5, '2026-11-29T18:00:00.000Z', 124, 77, 69, NULL, 'Evening check'),
  (5, '2026-11-30T08:55:00.000Z', 125, 78, 70, 95.0, 'Recent morning reading');

-- Patient 6: Mateo Alvarez (8 readings, includes elevated BP and elevated glucose)
INSERT INTO readings (patient, recorded_at, systolic, diastolic, heart_rate, glucose_mg_dl, note) VALUES
  (6, '2026-11-24T08:00:00.000Z', 127, 81, 73, 104.0, 'Morning baseline'),
  (6, '2026-11-25T08:10:00.000Z', 131, 83, 75, 109.0, 'Morning check'),
  (6, '2026-11-25T20:00:00.000Z', 149, 94, 86, 174.0, 'High BP & high glucose reading'),
  (6, '2026-11-26T08:05:00.000Z', 126, 80, 72, 101.0, 'Morning recovery check'),
  (6, '2026-11-27T14:00:00.000Z', 128, 82, 74, 105.0, 'Afternoon check'),
  (6, '2026-11-28T09:15:00.000Z', 124, 79, 70, 97.0, 'Weekend check'),
  (6, '2026-11-29T19:10:00.000Z', 125, 80, 71, NULL, 'Evening check'),
  (6, '2026-11-30T08:10:00.000Z', 126, 80, 72, 100.0, 'Latest morning reading');
