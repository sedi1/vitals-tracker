<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://vitals-tracker-api-uk4e.onrender.com';
const TOKEN_STORAGE_KEY = 'vitals_auth_token';

const patients = ref([]);
const latestByPatient = ref({});
const loading = ref(true);
const errorMessage = ref('');

function getAuthHeaders(extraHeaders = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders
  };
}

function flagReading(r) {
  if (!r) return { label: 'No readings', level: 'neutral' };
  const flags = [];
  if (r.systolic >= 140 || r.diastolic >= 90) flags.push('High BP');
  else if (r.systolic < 90 || r.diastolic < 60) flags.push('Low BP');
  if (r.heart_rate > 100) flags.push('Tachycardia');
  else if (r.heart_rate < 50) flags.push('Bradycardia');
  if (r.glucose_mg_dl != null && r.glucose_mg_dl >= 126) flags.push('Elevated Glucose');

  if (flags.length === 0) return { label: 'Normal', level: 'normal' };
  return { label: flags.join(' · '), level: 'alert' };
}

async function loadPatients() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/patients`, {
      headers,
      credentials: 'include'
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    const list = await res.json();
    patients.value = Array.isArray(list) ? list : [];

    const pairs = await Promise.all(
      patients.value.map(async (p) => {
        try {
          const rRes = await fetch(`${API_BASE_URL}/api/patients/${p.id}/readings`, {
            headers,
            credentials: 'include'
          });
          if (!rRes.ok) return [p.id, null];
          const rList = await rRes.json();
          return [p.id, Array.isArray(rList) && rList.length > 0 ? rList[0] : null];
        } catch {
          return [p.id, null];
        }
      })
    );
    latestByPatient.value = Object.fromEntries(pairs);
  } catch (err) {
    errorMessage.value = err.message || 'Failed to load patients.';
  } finally {
    loading.value = false;
  }
}

onMounted(loadPatients);
</script>

<template>
  <section>
    <div class="section-header">
      <h2>Patients</h2>
      <button type="button" @click="loadPatients" :disabled="loading">
        {{ loading ? 'Refreshing...' : 'Refresh' }}
      </button>
    </div>

    <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>
    <p v-else-if="loading" class="muted">Loading patients...</p>
    <p v-else-if="patients.length === 0" class="muted">No patients found.</p>

    <div v-else class="patient-grid">
      <RouterLink
        v-for="patient in patients"
        :key="patient.id"
        :to="{ name: 'patient-detail', params: { id: patient.id } }"
        class="patient-card"
      >
        <div class="card-top">
          <h3>{{ patient.name }}</h3>
          <span
            class="flag-pill"
            :class="`flag-${flagReading(latestByPatient[patient.id]).level}`"
          >
            {{ flagReading(latestByPatient[patient.id]).label }}
          </span>
        </div>
        <p class="condition">{{ patient.condition }}</p>
        <p class="meta">
          Born {{ patient.birth_year }} · {{ patient.reading_count ?? 0 }} readings
        </p>
        <div v-if="latestByPatient[patient.id]" class="latest-vitals">
          <span>
            BP: <strong>{{ latestByPatient[patient.id].systolic }}/{{ latestByPatient[patient.id].diastolic }}</strong> mmHg
          </span>
          <span>
            HR: <strong>{{ latestByPatient[patient.id].heart_rate }}</strong> bpm
          </span>
          <span v-if="latestByPatient[patient.id].glucose_mg_dl != null">
            Glucose: <strong>{{ latestByPatient[patient.id].glucose_mg_dl }}</strong> mg/dL
          </span>
        </div>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-header h2 {
  margin: 0;
}

.patient-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.patient-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border: 1px solid #d9e2ec;
  border-radius: 10px;
  background: #ffffff;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.patient-card:hover {
  border-color: #334e68;
  transform: translateY(-1px);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.card-top h3 {
  margin: 0;
  font-size: 1.1rem;
}

.condition {
  margin: 0;
  color: #334e68;
  font-size: 0.92rem;
}

.meta {
  margin: 0;
  color: #627d98;
  font-size: 0.85rem;
}

.latest-vitals {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 8px;
  margin-top: 4px;
  border-top: 1px solid #f0f4f8;
  font-size: 0.88rem;
}

.flag-pill {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.flag-normal {
  background: #ecfdf3;
  color: #027a48;
}

.flag-alert {
  background: #fef3f2;
  color: #b42318;
}

.flag-neutral {
  background: #f0f4f8;
  color: #486581;
}

.error-message {
  color: #b42318;
  background: #fef3f2;
  border: 1px solid #fecdca;
  padding: 10px 12px;
  border-radius: 6px;
}

.muted {
  color: #627d98;
}
</style>
