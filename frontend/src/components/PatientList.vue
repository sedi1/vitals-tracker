<script setup>
defineProps({
  patients: {
    type: Array,
    required: true
  },
  selectedPatientId: {
    type: [Number, String, null],
    default: null
  },
  loading: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['select-patient']);

function formatLatestReading(isoString) {
  if (!isoString) return 'No readings';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function handleSelect(patient) {
  emit('select-patient', patient);
}
</script>

<template>
  <section class="panel" aria-label="Patients list">
    <h2>Patients</h2>

    <p v-if="loading" class="status-message" role="status">
      Loading patients...
    </p>

    <p v-else-if="errorMessage" class="error-message" role="alert">
      {{ errorMessage }}
    </p>

    <p v-else-if="patients.length === 0" class="status-message">
      No patients found.
    </p>

    <ul v-else class="patient-list">
      <li v-for="patient in patients" :key="patient.id">
        <button
          type="button"
          class="patient-btn"
          :class="{ active: patient.id === selectedPatientId }"
          @click="handleSelect(patient)"
        >
          <div>
            <div class="patient-name">{{ patient.name }}</div>
            <div class="patient-meta">
              Born {{ patient.birth_year }} · {{ patient.condition }}
            </div>
          </div>
          <div class="patient-stats">
            <div class="patient-count">{{ patient.reading_count }} readings</div>
            <div>{{ formatLatestReading(patient.latest_reading_at) }}</div>
          </div>
        </button>
      </li>
    </ul>
  </section>
</template>
