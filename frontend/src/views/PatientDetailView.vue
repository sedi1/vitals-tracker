<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import dayjs from 'dayjs';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://vitals-tracker-api-uk4e.onrender.com';
const TOKEN_STORAGE_KEY = 'vitals_auth_token';

const route = useRoute();
const patient = ref(null);
const readings = ref([]);
const loading = ref(true);
const errorMessage = ref('');

// Date range filter state (YYYY-MM-DD)
const startDate = ref('');
const endDate = ref('');

// New reading form state
const systolic = ref(120);
const diastolic = ref(80);
const heartRate = ref(72);
const glucose = ref('');
const note = ref('');
const savingReading = ref(false);
const formError = ref('');

const patientId = computed(() => Number(route.params.id));

function getAuthHeaders(extraHeaders = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders
  };
}

function parseReadingDate(value) {
  if (!value) return null;
  const normalized = typeof value === 'string' && !value.includes('T') && value.includes(' ')
    ? value.replace(' ', 'T') + 'Z'
    : value;
  const d = dayjs(normalized);
  return d.isValid() ? d : null;
}

function formatTimestamp(value) {
  const d = parseReadingDate(value);
  return d ? d.format('MMM D, YYYY · h:mm A') : String(value || '');
}

const filteredReadings = computed(() => {
  const start = startDate.value ? dayjs(startDate.value).startOf('day') : null;
  const end = endDate.value ? dayjs(endDate.value).endOf('day') : null;

  return readings.value.filter((r) => {
    const d = parseReadingDate(r.recorded_at);
    if (!d) return true;
    if (start && start.isValid() && d.isBefore(start)) return false;
    if (end && end.isValid() && d.isAfter(end)) return false;
    return true;
  });
});

function clearDateFilter() {
  startDate.value = '';
  endDate.value = '';
}

function getFlags(r) {
  const flags = [];
  if (r.systolic >= 140 || r.diastolic >= 90) flags.push('High BP');
  else if (r.systolic < 90 || r.diastolic < 60) flags.push('Low BP');
  if (r.heart_rate > 100) flags.push('Tachycardia');
  else if (r.heart_rate < 50) flags.push('Bradycardia');
  if (r.glucose_mg_dl != null && r.glucose_mg_dl >= 126) flags.push('Elevated Glucose');
  return flags;
}

function csvCell(value) {
  const str = value == null ? '' : String(value);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportReadingsCsv() {
  if (!patient.value || filteredReadings.value.length === 0) return;

  const headers = [
    'id',
    'patient_name',
    'recorded_at_iso',
    'recorded_at_display',
    'systolic_mmhg',
    'diastolic_mmhg',
    'heart_rate_bpm',
    'glucose_mg_dl',
    'flags',
    'note'
  ];

  const rows = filteredReadings.value.map((r) => [
    csvCell(r.id),
    csvCell(patient.value.name),
    csvCell(r.recorded_at),
    csvCell(formatTimestamp(r.recorded_at)),
    csvCell(r.systolic),
    csvCell(r.diastolic),
    csvCell(r.heart_rate),
    csvCell(r.glucose_mg_dl ?? ''),
    csvCell(getFlags(r).join('; ')),
    csvCell(r.note ?? '')
  ]);

  const csvContent = [headers.map(csvCell).join(','), ...rows.map((row) => row.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const slug = (patient.value.name || `patient-${patient.value.id}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const rangePart =
    startDate.value || endDate.value
      ? `_${startDate.value || 'start'}_to_${endDate.value || 'end'}`
      : '';

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${slug}-readings${rangePart}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Chronological points for SVG chart based on filtered readings
const chartSeries = computed(() => {
  const chronological = [...filteredReadings.value].reverse();
  if (chronological.length === 0) return null;

  const width = 640;
  const height = 220;
  const padLeft = 42;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    180,
    ...chronological.map((r) => Math.max(r.systolic || 0, r.heart_rate || 0))
  );
  const minVal = Math.min(
    40,
    ...chronological.map((r) => Math.min(r.diastolic || 999, r.heart_rate || 999))
  );
  const span = Math.max(1, maxVal - minVal);

  function xAt(idx) {
    if (chronological.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (chronological.length - 1)) * plotW;
  }

  function yAt(val) {
    return padTop + (1 - (val - minVal) / span) * plotH;
  }

  function toPoints(extractor) {
    return chronological
      .map((r, idx) => {
        const v = extractor(r);
        if (v == null || Number.isNaN(Number(v))) return null;
        return { x: xAt(idx), y: yAt(Number(v)), label: `${v}` };
      })
      .filter(Boolean);
  }

  const sysPts = toPoints((r) => r.systolic);
  const diaPts = toPoints((r) => r.diastolic);
  const hrPts = toPoints((r) => r.heart_rate);

  return {
    width,
    height,
    minVal,
    maxVal,
    padLeft,
    padTop,
    plotH,
    sysLine: sysPts.map((p) => `${p.x},${p.y}`).join(' '),
    diaLine: diaPts.map((p) => `${p.x},${p.y}`).join(' '),
    hrLine: hrPts.map((p) => `${p.x},${p.y}`).join(' '),
    sysPts,
    diaPts,
    hrPts
  };
});

async function loadPatientDetail() {
  loading.value = true;
  errorMessage.value = '';
  patient.value = null;
  readings.value = [];

  try {
    const headers = getAuthHeaders();
    const [pRes, rRes] = await Promise.all([
      fetch(`${API_BASE_URL}/api/patients`, { headers, credentials: 'include' }),
      fetch(`${API_BASE_URL}/api/patients/${patientId.value}/readings`, {
        headers,
        credentials: 'include'
      })
    ]);

    if (!pRes.ok) {
      const data = await pRes.json().catch(() => ({}));
      throw new Error(data.error || `Failed to load patient (${pRes.status})`);
    }
    const allPatients = await pRes.json();
    patient.value = Array.isArray(allPatients)
      ? allPatients.find((p) => Number(p.id) === patientId.value) || null
      : null;

    if (!patient.value) {
      throw new Error('Patient not found.');
    }

    if (!rRes.ok) {
      const data = await rRes.json().catch(() => ({}));
      throw new Error(data.error || `Failed to load readings (${rRes.status})`);
    }
    const rList = await rRes.json();
    readings.value = Array.isArray(rList) ? rList : [];
  } catch (err) {
    errorMessage.value = err.message || 'Unable to load patient details.';
  } finally {
    loading.value = false;
  }
}

async function handleAddReading(e) {
  e.preventDefault();
  formError.value = '';
  savingReading.value = true;

  try {
    const payload = {
      systolic: Number(systolic.value),
      diastolic: Number(diastolic.value),
      heart_rate: Number(heartRate.value),
      glucose_mg_dl: glucose.value === '' ? null : Number(glucose.value),
      note: note.value
    };

    const res = await fetch(`${API_BASE_URL}/api/patients/${patientId.value}/readings`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      formError.value = data.error || 'Could not save reading.';
      return;
    }

    readings.value = [data, ...readings.value];
    glucose.value = '';
    note.value = '';
  } catch {
    formError.value = 'Network error saving reading.';
  } finally {
    savingReading.value = false;
  }
}

watch(patientId, () => {
  clearDateFilter();
  loadPatientDetail();
});
onMounted(loadPatientDetail);
</script>

<template>
  <section class="detail-page">
    <div class="detail-nav">
      <RouterLink to="/" class="back-link">← Back to all patients</RouterLink>
      <div class="nav-actions">
        <button
          type="button"
          @click="exportReadingsCsv"
          :disabled="loading || filteredReadings.length === 0"
        >
          Export CSV
        </button>
        <button type="button" @click="loadPatientDetail" :disabled="loading">Refresh</button>
      </div>
    </div>

    <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>
    <p v-else-if="loading" class="muted">Loading patient record...</p>

    <template v-else-if="patient">
      <div class="patient-banner">
        <div>
          <h2>{{ patient.name }}</h2>
          <p class="condition">{{ patient.condition }}</p>
        </div>
        <div class="banner-meta">
          <span>Birth Year: <strong>{{ patient.birth_year }}</strong></span>
          <span>
            Showing: <strong>{{ filteredReadings.length }}</strong> / {{ readings.length }}
          </span>
        </div>
      </div>

      <div class="panel">
        <h3>Date Range Filter</h3>
        <div class="filter-bar">
          <label>
            From Date
            <input v-model="startDate" type="date" />
          </label>
          <label>
            To Date
            <input v-model="endDate" type="date" />
          </label>
          <button
            type="button"
            @click="clearDateFilter"
            :disabled="!startDate && !endDate"
          >
            Clear dates
          </button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3>Vitals Trend (SVG)</h3>
          <div class="legend">
            <span><i class="swatch sys"></i> Systolic</span>
            <span><i class="swatch dia"></i> Diastolic</span>
            <span><i class="swatch hr"></i> Heart Rate</span>
          </div>
        </div>

        <p v-if="!chartSeries" class="muted">No readings in this date range to plot.</p>
        <svg
          v-else
          :viewBox="`0 0 ${chartSeries.width} ${chartSeries.height}`"
          class="vitals-chart"
          role="img"
          :aria-label="`Vitals chart for ${patient.name}`"
        >
          <line
            :x1="chartSeries.padLeft"
            :y1="chartSeries.padTop"
            :x2="chartSeries.padLeft"
            :y2="chartSeries.padTop + chartSeries.plotH"
            stroke="#cbd2d9"
          />
          <line
            :x1="chartSeries.padLeft"
            :y1="chartSeries.padTop + chartSeries.plotH"
            :x2="chartSeries.width - chartSeries.padRight"
            :y2="chartSeries.padTop + chartSeries.plotH"
            stroke="#cbd2d9"
          />
          <text :x="8" :y="chartSeries.padTop + 10" font-size="11" fill="#627d98">
            {{ chartSeries.maxVal }}
          </text>
          <text
            :x="8"
            :y="chartSeries.padTop + chartSeries.plotH"
            font-size="11"
            fill="#627d98"
          >
            {{ chartSeries.minVal }}
          </text>

          <polyline
            fill="none"
            stroke="#c026d3"
            stroke-width="2.5"
            :points="chartSeries.sysLine"
          />
          <polyline
            fill="none"
            stroke="#0284c7"
            stroke-width="2.5"
            :points="chartSeries.diaLine"
          />
          <polyline
            fill="none"
            stroke="#d97706"
            stroke-width="2.5"
            :points="chartSeries.hrLine"
          />

          <circle
            v-for="(pt, i) in chartSeries.sysPts"
            :key="`sys-${i}`"
            :cx="pt.x"
            :cy="pt.y"
            r="3.5"
            fill="#c026d3"
          />
          <circle
            v-for="(pt, i) in chartSeries.diaPts"
            :key="`dia-${i}`"
            :cx="pt.x"
            :cy="pt.y"
            r="3.5"
            fill="#0284c7"
          />
          <circle
            v-for="(pt, i) in chartSeries.hrPts"
            :key="`hr-${i}`"
            :cx="pt.x"
            :cy="pt.y"
            r="3.5"
            fill="#d97706"
          />
        </svg>
      </div>

      <div class="panel">
        <h3>Record New Reading</h3>
        <form @submit="handleAddReading" class="reading-form">
          <label>
            Systolic (mmHg)
            <input v-model.number="systolic" type="number" min="50" max="280" required />
          </label>
          <label>
            Diastolic (mmHg)
            <input v-model.number="diastolic" type="number" min="30" max="180" required />
          </label>
          <label>
            Heart Rate (bpm)
            <input v-model.number="heartRate" type="number" min="20" max="260" required />
          </label>
          <label>
            Glucose (mg/dL, optional)
            <input v-model="glucose" type="number" step="0.1" min="20" max="700" />
          </label>
          <label class="note-field">
            Note
            <input v-model="note" type="text" maxlength="500" placeholder="Optional clinical note" />
          </label>
          <div class="form-actions">
            <button type="submit" :disabled="savingReading">
              {{ savingReading ? 'Saving...' : 'Add Reading' }}
            </button>
          </div>
        </form>
        <p v-if="formError" class="error-message">{{ formError }}</p>
      </div>

      <div class="panel">
        <h3>Readings History (newest first)</h3>
        <p v-if="filteredReadings.length === 0" class="muted">
          No readings match the selected date range.
        </p>
        <ul v-else class="readings-list">
          <li v-for="r in filteredReadings" :key="r.id" class="reading-item">
            <div class="reading-main">
              <strong>{{ r.systolic }}/{{ r.diastolic }} mmHg</strong>
              <span>HR: {{ r.heart_rate }} bpm</span>
              <span v-if="r.glucose_mg_dl != null">Glucose: {{ r.glucose_mg_dl }} mg/dL</span>
              <span
                v-for="flag in getFlags(r)"
                :key="flag"
                class="flag-badge"
              >
                {{ flag }}
              </span>
            </div>
            <p v-if="r.note" class="reading-note">{{ r.note }}</p>
            <span class="timestamp">{{ formatTimestamp(r.recorded_at) }}</span>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>

<style scoped>
.detail-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.nav-actions {
  display: flex;
  gap: 8px;
}

.back-link {
  color: #102a43;
  text-decoration: none;
  font-weight: 600;
}

.back-link:hover {
  text-decoration: underline;
}

.patient-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 18px 20px;
  border: 1px solid #d9e2ec;
  border-radius: 10px;
  background: #f8fafc;
  margin-bottom: 20px;
}

.patient-banner h2 {
  margin: 0;
}

.condition {
  margin: 4px 0 0;
  color: #486581;
}

.banner-meta {
  display: flex;
  gap: 16px;
  font-size: 0.92rem;
}

.panel {
  padding: 18px 20px;
  border: 1px solid #d9e2ec;
  border-radius: 10px;
  background: #ffffff;
  margin-bottom: 20px;
}

.panel h3 {
  margin: 0 0 14px;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: end;
}

.filter-bar label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.88rem;
  font-weight: 500;
}

.filter-bar input {
  padding: 7px 9px;
  border: 1px solid #bcccdc;
  border-radius: 6px;
  font-size: 0.92rem;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.panel-header h3 {
  margin: 0;
}

.legend {
  display: flex;
  gap: 14px;
  font-size: 0.85rem;
  color: #486581;
}

.swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
}

.swatch.sys {
  background: #c026d3;
}

.swatch.dia {
  background: #0284c7;
}

.swatch.hr {
  background: #d97706;
}

.vitals-chart {
  width: 100%;
  height: auto;
  display: block;
}

.reading-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  align-items: end;
}

.reading-form label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.88rem;
  font-weight: 500;
}

.reading-form input {
  padding: 7px 9px;
  border: 1px solid #bcccdc;
  border-radius: 6px;
  font-size: 0.92rem;
}

.note-field {
  grid-column: span 2;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

.readings-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reading-item {
  padding: 12px 14px;
  border: 1px solid #e4e7eb;
  border-radius: 8px;
}

.reading-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.flag-badge {
  background: #fef3f2;
  color: #b42318;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
}

.reading-note {
  margin: 6px 0 4px;
  color: #334e68;
  font-size: 0.9rem;
}

.timestamp {
  font-size: 0.8rem;
  color: #7b8794;
}

.error-message {
  color: #b42318;
  background: #fef3f2;
  border: 1px solid #fecdca;
  padding: 10px 12px;
  border-radius: 6px;
  margin-top: 10px;
}

.muted {
  color: #627d98;
}
</style>
