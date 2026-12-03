<script setup>
import { computed, ref, watch } from 'vue';
import { getReadingFlags } from '../utils/flags.js';
import TrendChart from './TrendChart.vue';

const props = defineProps({
  patient: { type: Object, default: null },
  readings: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: '' },
  saving: { type: Boolean, default: false },
  saveError: { type: String, default: '' }
});

const emit = defineEmits(['add-reading']);

const systolic = ref('');
const diastolic = ref('');
const heartRate = ref('');
const glucoseMgDl = ref('');
const note = ref('');
const formError = ref('');

const readingsWithFlags = computed(() =>
  props.readings.map((r) => ({
    ...r,
    flags: getReadingFlags(r)
  }))
);

const flagSummary = computed(() => {
  const total = readingsWithFlags.value.length;
  const flaggedCount = readingsWithFlags.value.filter((r) => r.flags.length > 0).length;
  return `${flaggedCount} of ${total} readings flagged`;
});

watch(
  () => props.patient?.id,
  () => {
    formError.value = '';
    systolic.value = '';
    diastolic.value = '';
    heartRate.value = '';
    glucoseMgDl.value = '';
    note.value = '';
  }
);

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function handleSubmit() {
  if (props.saving) return;
  formError.value = '';

  const sys = Number(systolic.value);
  const dia = Number(diastolic.value);
  const hr = Number(heartRate.value);

  if (!Number.isInteger(sys) || sys < 50 || sys > 280) {
    formError.value = 'Systolic must be an integer between 50 and 280 mmHg.';
    return;
  }
  if (!Number.isInteger(dia) || dia < 30 || dia > 180) {
    formError.value = 'Diastolic must be an integer between 30 and 180 mmHg.';
    return;
  }
  if (!Number.isInteger(hr) || hr < 20 || hr > 260) {
    formError.value = 'Heart rate must be an integer between 20 and 260 bpm.';
    return;
  }

  let glucose = null;
  if (glucoseMgDl.value !== '') {
    const parsedGlucose = Number(glucoseMgDl.value);
    if (!Number.isFinite(parsedGlucose) || parsedGlucose < 20 || parsedGlucose > 700) {
      formError.value = 'Glucose must be between 20 and 700 mg/dL.';
      return;
    }
    glucose = Math.round(parsedGlucose * 10) / 10;
  }

  emit('add-reading', {
    payload: {
      systolic: sys,
      diastolic: dia,
      heart_rate: hr,
      glucose_mg_dl: glucose,
      note: note.value.trim()
    },
    onSuccess: () => {
      systolic.value = '';
      diastolic.value = '';
      heartRate.value = '';
      glucoseMgDl.value = '';
      note.value = '';
    }
  });
}
</script>

<template>
  <section class="detail-panel">
    <p v-if="!patient" class="placeholder">
      Select a patient on the left to view their readings (newest first).
    </p>

    <template v-else>
      <div class="detail-header">
        <div>
          <h2>{{ patient.name }}</h2>
          <p class="muted">
            Born {{ patient.birth_year }} · {{ patient.condition }}
          </p>
        </div>
        <div class="detail-meta">
          <span class="flag-summary">{{ flagSummary }}</span>
          <span class="muted">Readings (newest first)</span>
        </div>
      </div>

      <p v-if="loading" class="muted">Loading readings...</p>
      <p v-else-if="errorMessage" class="error-banner">{{ errorMessage }}</p>
      <p v-else-if="readingsWithFlags.length === 0" class="muted">No readings recorded yet.</p>

      <template v-else>
        <TrendChart :readings="readingsWithFlags" />

        <table class="readings-table">
          <thead>
            <tr>
              <th>TIME TAKEN</th>
              <th>BP (MMHG)</th>
              <th>HR (BPM)</th>
              <th>GLUCOSE</th>
              <th>FLAGS</th>
              <th>NOTE</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in readingsWithFlags" :key="r.id">
              <td>{{ formatTimestamp(r.recorded_at) }}</td>
              <td><strong>{{ r.systolic }}/{{ r.diastolic }}</strong></td>
              <td>{{ r.heart_rate }}</td>
              <td>{{ r.glucose_mg_dl != null ? `${Number(r.glucose_mg_dl).toFixed(1)} mg/dL` : '—' }}</td>
              <td>
                <div v-if="r.flags.length > 0" class="flag-badges">
                  <span
                    v-for="flag in r.flags"
                    :key="flag.key"
                    class="flag-badge"
                  >
                    {{ flag.label }}
                  </span>
                </div>
                <span v-else class="muted">—</span>
              </td>
              <td>{{ r.note || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </template>

      <form class="reading-form" @submit.prevent="handleSubmit">
        <h3>Add Synthetic Reading</h3>

        <div class="form-grid">
          <label>
            Systolic (mmHg)
            <input
              v-model="systolic"
              type="number"
              min="50"
              max="280"
              step="1"
              required
              :disabled="saving"
            />
          </label>

          <label>
            Diastolic (mmHg)
            <input
              v-model="diastolic"
              type="number"
              min="30"
              max="180"
              step="1"
              required
              :disabled="saving"
            />
          </label>

          <label>
            Heart Rate (bpm)
            <input
              v-model="heartRate"
              type="number"
              min="20"
              max="260"
              step="1"
              required
              :disabled="saving"
            />
          </label>

          <label>
            Glucose (mg/dL, optional)
            <input
              v-model="glucoseMgDl"
              type="number"
              min="20"
              max="700"
              step="0.1"
              placeholder="Optional"
              :disabled="saving"
            />
          </label>
        </div>

        <label class="note-field">
          Note
          <input
            v-model="note"
            type="text"
            maxlength="500"
            placeholder="Synthetic reading note"
            :disabled="saving"
          />
        </label>

        <p v-if="formError || saveError" class="error-banner">
          {{ formError || saveError }}
        </p>

        <button type="submit" :disabled="saving">
          {{ saving ? 'Saving...' : 'Save' }}
        </button>
      </form>
    </template>
  </section>
</template>
