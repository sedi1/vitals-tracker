<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink, RouterView, useRouter } from 'vue-router';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://vitals-tracker-api-uk4e.onrender.com';
const TOKEN_STORAGE_KEY = 'vitals_auth_token';

const DEMO_USERNAME = 'clinician';
const DEMO_PASSWORD = 'vitals123';

const router = useRouter();
const user = ref(null);
const authLoading = ref(true);
const username = ref('');
const password = ref('');
const showPassword = ref(false);
const authError = ref('');
const submittingLogin = ref(false);

const drugQuery = ref('');
const brandNames = ref([]);
const drugLoading = ref(false);
const drugMessage = ref('');
const drugMessageType = ref('info');
const hasSearchedDrug = ref(false);
const copiedBrands = ref(false);

const quickSuggestions = ['lisinopril', 'metformin', 'atorvastatin', 'amlodipine'];

const lookupStatusLabel = computed(() => {
  if (drugLoading.value) return 'openFDA: Searching…';
  if (brandNames.value.length > 0) return `openFDA: ${brandNames.value.length} Brands`;
  if (hasSearchedDrug.value) return 'openFDA: Ready';
  return 'openFDA: Live';
});

function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

function fillDemoCredentials() {
  username.value = DEMO_USERNAME;
  password.value = DEMO_PASSWORD;
  authError.value = '';
}

async function checkAuth() {
  authLoading.value = true;
  try {
    const token = getStoredToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers,
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      user.value = data.user || null;
    } else {
      setStoredToken('');
      user.value = null;
    }
  } catch {
    user.value = null;
  } finally {
    authLoading.value = false;
  }
}

async function handleLogin(e) {
  e.preventDefault();
  authError.value = '';
  submittingLogin.value = true;
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        username: username.value.trim(),
        password: password.value
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      authError.value = data.error || 'Sign-in failed. Please check your credentials.';
      return;
    }
    if (data.token) {
      setStoredToken(data.token);
    }
    user.value = data.user;
    password.value = '';
    showPassword.value = false;
    await router.replace('/');
  } catch {
    authError.value = 'Network error while signing in. Please try again.';
  } finally {
    submittingLogin.value = false;
  }
}

async function handleLogout() {
  try {
    const token = getStoredToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers,
      credentials: 'include'
    });
  } finally {
    setStoredToken('');
    user.value = null;
    showPassword.value = false;
    clearDrugLookup();
    await router.replace('/');
  }
}

function clearDrugLookup() {
  drugQuery.value = '';
  brandNames.value = [];
  drugMessage.value = '';
  drugMessageType.value = 'info';
  hasSearchedDrug.value = false;
  copiedBrands.value = false;
}

async function runDrugSearch(rawTerm) {
  const term = String(rawTerm ?? '').trim();
  brandNames.value = [];
  drugMessage.value = '';
  drugMessageType.value = 'info';
  hasSearchedDrug.value = true;
  copiedBrands.value = false;

  if (!term) {
    drugMessage.value = 'Enter a generic drug name above or choose a sample medication to search.';
    return;
  }

  drugLoading.value = true;
  try {
    const url = `https://api.fda.gov/drug/label.json?search=openfda.generic_name:${encodeURIComponent(term)}&limit=5`;
    const res = await fetch(url);

    if (res.status === 404) {
      drugMessage.value = `No brand names found for "${term}".`;
      return;
    }
    if (!res.ok) {
      drugMessage.value = 'Unable to reach openFDA right now. Please try again shortly.';
      drugMessageType.value = 'error';
      return;
    }

    const data = await res.json();
    const names = Array.from(
      new Set(
        (data.results || [])
          .flatMap((item) => item?.openfda?.brand_name || [])
          .map((name) => String(name).trim())
          .filter(Boolean)
      )
    );

    if (names.length === 0) {
      drugMessage.value = `No brand names found for "${term}".`;
    } else {
      brandNames.value = names;
    }
  } catch {
    drugMessage.value = 'Network error while searching openFDA.';
    drugMessageType.value = 'error';
  } finally {
    drugLoading.value = false;
  }
}

function handleDrugSearch() {
  runDrugSearch(drugQuery.value);
}

function selectSuggestion(sample) {
  drugQuery.value = sample;
  runDrugSearch(sample);
}

async function copyBrandList() {
  if (brandNames.value.length === 0 || !navigator?.clipboard) return;
  try {
    await navigator.clipboard.writeText(brandNames.value.join(', '));
    copiedBrands.value = true;
    window.setTimeout(() => {
      copiedBrands.value = false;
    }, 1800);
  } catch {
    copiedBrands.value = false;
  }
}

onMounted(checkAuth);
</script>

<template>
  <div class="app-shell pill-theme">
    <div v-if="authLoading" class="auth-loading-box" role="status" aria-live="polite">
      <span class="pulse-dot" aria-hidden="true"></span>
      <p class="loading-text">Verifying your clinician session...</p>
    </div>

    <section v-else-if="!user" class="login-layout" aria-label="Clinician sign in">
      <aside class="login-showcase">
        <span class="spark-badge-rose">Vitals Studio</span>
        <h1>Vitals Tracker</h1>

        <ul class="feature-highlights">
          <li>
            <span class="highlight-num" aria-hidden="true">01</span>
            <div>
              <strong>Patient Vitals Roster</strong>
              <span>Browse synthetic profiles and longitudinal BP, HR, and glucose readings.</span>
            </div>
          </li>
          <li>
            <span class="highlight-num" aria-hidden="true">02</span>
            <div>
              <strong>Trends, Filters &amp; Export</strong>
              <span>Visualize vitals over time, filter by date range, and export CSV reports.</span>
            </div>
          </li>
          <li>
            <span class="highlight-num" aria-hidden="true">03</span>
            <div>
              <strong>openFDA Drug Lookup</strong>
              <span>Query generic names for matching brand names in real time without saving.</span>
            </div>
          </li>
        </ul>
      </aside>

      <div class="auth-card">
        <div class="auth-header">
          <h2>Sign In</h2>
          <p class="subtitle">Access your Vitals Tracker workspace</p>
        </div>

        <div class="demo-panel" aria-label="Demo sign-in credentials">
          <div class="demo-panel-header">
            <span class="demo-title">Demo Credentials</span>
            <button type="button" class="btn-fill-demo" @click="fillDemoCredentials">
              Auto-fill
            </button>
          </div>
          <div class="demo-grid">
            <div class="demo-row">
              <span>Username</span>
              <code>{{ DEMO_USERNAME }}</code>
            </div>
            <div class="demo-row">
              <span>Password</span>
              <code>{{ DEMO_PASSWORD }}</code>
            </div>
          </div>
        </div>

        <form @submit="handleLogin" class="auth-form" novalidate>
          <div class="field-group">
            <label for="login-username">Username</label>
            <input
              id="login-username"
              v-model="username"
              type="text"
              placeholder="Enter username"
              autocomplete="username"
              required
            />
          </div>

          <div class="field-group">
            <div class="label-row">
              <label for="login-password">Password</label>
              <button
                type="button"
                class="link-toggle"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Enter password"
              autocomplete="current-password"
              required
            />
          </div>

          <p v-if="authError" class="error-message" role="alert">{{ authError }}</p>

          <button type="submit" class="btn-berry btn-block" :disabled="submittingLogin">
            {{ submittingLogin ? 'Signing in...' : 'Sign In →' }}
          </button>
        </form>

        <p class="card-footnote">™ Sedinam Esiape · Synthetic demo environment</p>
      </div>
    </section>

    <template v-else>
      <header class="topbar">
        <div class="brand-group">
          <span class="pulse-dot" aria-hidden="true"></span>
          <div>
            <RouterLink to="/" class="brand-link">
              <h1>Vitals Tracker</h1>
            </RouterLink>
            <p class="subtitle">Synthetic patient list &amp; vitals history</p>
          </div>
        </div>

        <nav class="session-controls" aria-label="Session and navigation">
          <span class="status-pill">{{ lookupStatusLabel }}</span>
          <RouterLink to="/" class="nav-pill">Patients</RouterLink>
          <span class="user-badge" title="Signed-in account">{{ user.username }}</span>
          <button type="button" class="btn-soft btn-sm" @click="handleLogout">Sign out</button>
        </nav>
      </header>

      <main class="page-content">
        <RouterView />

        <section class="drug-lookup-card" aria-labelledby="drug-lookup-heading">
          <div class="drug-lookup-header">
            <div>
              <span class="spark-badge">openFDA Reference · Not Saved</span>
              <h2 id="drug-lookup-heading">Drug Lookup Studio</h2>
              <p class="subtitle">Search by generic drug name to view matching brand names</p>
            </div>
            <button
              v-if="hasSearchedDrug || drugQuery || brandNames.length > 0"
              type="button"
              class="btn-soft btn-sm"
              @click="clearDrugLookup"
            >
              Clear
            </button>
          </div>

          <div class="quick-row" role="group" aria-label="Sample generic drug names">
            <span class="quick-label">Quick search:</span>
            <button
              v-for="sample in quickSuggestions"
              :key="sample"
              type="button"
              :class="['quick-pill', { 'is-active': drugQuery.trim().toLowerCase() === sample }]"
              :disabled="drugLoading"
              @click="selectSuggestion(sample)"
            >
              {{ sample }}
            </button>
          </div>

          <form @submit.prevent="handleDrugSearch" class="drug-lookup-form">
            <div class="search-input-wrap">
              <input
                v-model="drugQuery"
                type="text"
                placeholder="Enter generic drug name (e.g. lisinopril)"
                aria-label="Generic drug name"
              />
              <button
                v-if="drugQuery"
                type="button"
                class="input-clear-btn"
                aria-label="Clear drug search input"
                @click="drugQuery = ''"
              >
                ×
              </button>
            </div>
            <button type="submit" class="btn-berry" :disabled="drugLoading">
              {{ drugLoading ? 'Searching...' : 'Search' }}
            </button>
          </form>

          <p
            v-if="drugMessage"
            role="status"
            aria-live="polite"
            :class="['lookup-message', drugMessageType === 'error' ? 'is-error' : 'is-empty']"
          >
            {{ drugMessage }}
          </p>

          <div v-if="brandNames.length > 0" class="brand-results" aria-live="polite">
            <div class="results-meta">
              <span class="results-label">Brand names ({{ brandNames.length }})</span>
              <div class="results-right">
                <span class="results-hint">Source: openFDA drug label</span>
                <button type="button" class="btn-copy" @click="copyBrandList">
                  {{ copiedBrands ? 'Copied ✓' : 'Copy list' }}
                </button>
              </div>
            </div>
            <ul class="brand-list">
              <li v-for="brand in brandNames" :key="brand" class="brand-chip">
                {{ brand }}
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer class="app-footer">
        <span>Vitals Tracker ™ Sedinam Esiape</span>
        <span>Drug lookup powered by openFDA (not saved to database)</span>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.app-shell {
  max-width: 1120px;
  margin: 0 auto;
  padding: 26px 20px 56px;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #272224;
  font-variant-numeric: tabular-nums;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px 24px;
  margin-bottom: 24px;
  background: rgba(255, 253, 251, 0.88);
  backdrop-filter: blur(14px);
  border: 1.5px solid #eadfe4;
  border-radius: 999px;
  box-shadow: 0 12px 28px rgba(157, 23, 77, 0.08);
}

.brand-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.pulse-dot {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #db2777;
  box-shadow: 0 0 0 5px rgba(219, 39, 119, 0.18);
  flex-shrink: 0;
}

.brand-link {
  text-decoration: none;
  color: #272224;
}

.brand-link h1 {
  margin: 0;
  font-size: 1.65rem;
  font-weight: 800;
  letter-spacing: -0.025em;
}

.subtitle {
  margin: 3px 0 0;
  color: #6b6064;
  font-size: 0.9rem;
}

.session-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.status-pill {
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  color: #9d174d;
  background: #fdf2f8;
  border: 1px solid #fbcfe8;
}

.nav-pill {
  text-decoration: none;
  padding: 7px 15px;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 700;
  color: #272224;
  background: #f6f2ef;
  border: 1px solid #e4dbd6;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.14s ease;
}

.nav-pill:hover,
.nav-pill.router-link-active {
  background: #fce7f3;
  border-color: #f472b6;
  color: #9d174d;
  transform: translateY(-1px);
}

.user-badge {
  background: linear-gradient(135deg, #be185d 0%, #9d174d 100%);
  color: #ffffff;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 700;
}

.spark-badge {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #9d174d;
  background: #fdf2f8;
  border: 1px solid #fbcfe8;
  padding: 4px 12px;
  border-radius: 999px;
  margin-bottom: 10px;
}

.spark-badge-rose {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #fce7f3;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.25);
  padding: 4px 12px;
  border-radius: 999px;
  margin-bottom: 10px;
}

button {
  cursor: pointer;
  border-radius: 999px;
  padding: 9px 18px;
  font-size: 0.88rem;
  font-weight: 700;
  transition: transform 0.14s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.15s ease, box-shadow 0.15s ease;
}

button:hover:not(:disabled) {
  transform: translateY(-1.5px);
}

button:active:not(:disabled) {
  transform: translateY(0);
}

button:focus-visible,
a:focus-visible,
input:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(190, 24, 93, 0.24);
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-berry {
  background: linear-gradient(135deg, #be185d 0%, #9d174d 100%);
  border: 1px solid #9d174d;
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(190, 24, 93, 0.25);
}

.btn-berry:hover:not(:disabled) {
  background: linear-gradient(135deg, #9d174d 0%, #831843 100%);
}

.btn-soft {
  background: #fffdfb;
  border: 1px solid #dcd3ce;
  color: #272224;
}

.btn-soft:hover:not(:disabled) {
  background: #fdf2f8;
  border-color: #f9a8d4;
  color: #9d174d;
}

.btn-block {
  width: 100%;
  padding: 12px 20px;
  font-size: 0.96rem;
  margin-top: 4px;
}

.btn-sm {
  padding: 6px 14px;
  font-size: 0.82rem;
}

.auth-loading-box {
  max-width: 380px;
  margin: 96px auto;
  padding: 24px 28px;
  border-radius: 999px;
  background: #fffdfb;
  border: 1.5px solid #e7e0dc;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  box-shadow: 0 12px 28px rgba(39, 34, 36, 0.06);
}

.loading-text {
  margin: 0;
  color: #6b6064;
  font-weight: 600;
  font-size: 0.94rem;
}

.login-layout {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: 28px;
  align-items: center;
  min-height: calc(100vh - 130px);
  max-width: 980px;
  margin: 0 auto;
}

.login-showcase {
  padding: 34px;
  border-radius: 32px;
  background: linear-gradient(150deg, #3b1d2a 0%, #7a2149 58%, #be185d 100%);
  color: #fffdfb;
  box-shadow: 0 20px 44px rgba(59, 29, 42, 0.22);
}

.login-showcase h1 {
  margin: 0 0 20px;
  font-size: 2.3rem;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #ffffff;
}

.feature-highlights {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.feature-highlights li {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 13px 16px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.11);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.feature-highlights li div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.feature-highlights strong {
  font-size: 0.9rem;
  font-weight: 800;
  color: #ffffff;
}

.feature-highlights span:last-child {
  font-size: 0.83rem;
  color: #f3d5e2;
  line-height: 1.38;
}

.highlight-num {
  font-size: 0.78rem;
  font-weight: 800;
  color: #831843;
  background: #fce7f3;
  border-radius: 999px;
  padding: 3px 8px;
  margin-top: 1px;
  flex-shrink: 0;
}

.auth-card {
  padding: 32px;
  border: 1.5px solid #e7e0dc;
  border-radius: 32px;
  background: #fffdfb;
  box-shadow: 0 20px 44px rgba(39, 34, 36, 0.08);
}

.auth-header h2 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #272224;
}

.demo-panel {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 22px;
  background: #f8f5f2;
  border: 1px solid #e7e0dc;
}

.demo-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.demo-title {
  font-size: 0.74rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #9d174d;
}

.btn-fill-demo {
  padding: 4px 12px;
  font-size: 0.78rem;
  background: #fffdfb;
  border: 1px solid #f472b6;
  color: #be185d;
}

.btn-fill-demo:hover:not(:disabled) {
  background: #fdf2f8;
}

.demo-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.demo-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.84rem;
  color: #574e52;
  font-weight: 600;
}

.demo-row code {
  background: #fffdfb;
  border: 1px solid #e2dad5;
  border-radius: 999px;
  padding: 2px 10px;
  font-size: 0.83rem;
  font-weight: 700;
  color: #272224;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 20px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.field-group label {
  font-size: 0.88rem;
  font-weight: 700;
  color: #272224;
}

.link-toggle {
  padding: 2px 6px;
  font-size: 0.78rem;
  font-weight: 700;
  background: transparent;
  border: none;
  color: #be185d;
  transform: none;
}

.link-toggle:hover:not(:disabled) {
  text-decoration: underline;
  transform: none;
}

.field-group input {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 16px;
  border: 1.5px solid #dcd3ce;
  border-radius: 999px;
  font-size: 0.95rem;
  color: #272224;
  background: #ffffff;
}

.field-group input:focus {
  border-color: #be185d;
}

.error-message {
  color: #b42318;
  background: #fef3f2;
  border: 1px solid #fecdca;
  padding: 10px 16px;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 600;
  margin: 0;
}

.card-footnote {
  margin: 16px 0 0;
  text-align: center;
  font-size: 0.78rem;
  color: #8a7e83;
}

.drug-lookup-card {
  margin-top: 28px;
  padding: 26px 28px;
  border: 1.5px solid #eadfe4;
  border-radius: 30px;
  background:
    radial-gradient(circle at 92% 12%, rgba(251, 207, 232, 0.35) 0%, transparent 45%),
    #fffdfb;
  box-shadow: 0 14px 32px rgba(39, 34, 36, 0.06);
}

.drug-lookup-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.drug-lookup-card h2 {
  margin: 0;
  font-size: 1.32rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: #272224;
}

.quick-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.quick-label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #6b6064;
}

.quick-pill {
  padding: 5px 13px;
  font-size: 0.8rem;
  background: #f8f5f2;
  border: 1px solid #e2dad5;
  color: #272224;
}

.quick-pill:hover:not(:disabled),
.quick-pill.is-active {
  background: #fdf2f8;
  border-color: #ec4899;
  color: #9d174d;
}

.drug-lookup-form {
  display: flex;
  gap: 10px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.search-input-wrap {
  position: relative;
  flex: 1 1 260px;
  display: flex;
  align-items: center;
}

.search-input-wrap input {
  width: 100%;
  padding: 11px 38px 11px 16px;
  border: 1.5px solid #dcd3ce;
  border-radius: 999px;
  background: #ffffff;
  font-size: 0.95rem;
  color: #272224;
}

.search-input-wrap input:focus {
  border-color: #be185d;
}

.input-clear-btn {
  position: absolute;
  right: 8px;
  padding: 3px 8px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: #6b6064;
  font-size: 1.05rem;
  line-height: 1;
}

.input-clear-btn:hover:not(:disabled) {
  background: #f5f2ef;
  color: #272224;
  transform: none;
}

.lookup-message {
  margin: 14px 0 0;
  padding: 11px 16px;
  border-radius: 999px;
  font-size: 0.92rem;
  font-weight: 600;
}

.lookup-message.is-empty {
  background: #f8f5f2;
  color: #574e52;
  border: 1px solid #e7e0dc;
}

.lookup-message.is-error {
  background: #fef3f2;
  color: #b42318;
  border: 1px solid #fecdca;
}

.brand-results {
  margin-top: 18px;
}

.results-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.results-label {
  font-size: 0.84rem;
  font-weight: 800;
  color: #9d174d;
}

.results-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.results-hint {
  font-size: 0.78rem;
  color: #6b6064;
  font-weight: 600;
}

.btn-copy {
  padding: 4px 12px;
  font-size: 0.76rem;
  background: #ffffff;
  border: 1px solid #f9a8d4;
  color: #9d174d;
}

.btn-copy:hover:not(:disabled) {
  background: #fdf2f8;
}

.brand-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.brand-chip {
  background: linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%);
  color: #831843;
  border: 1px solid #f9a8d4;
  padding: 7px 15px;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 700;
}

.app-footer {
  margin-top: 34px;
  padding-top: 16px;
  border-top: 1px solid #e7e0dc;
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 0.8rem;
  color: #6b6064;
  font-weight: 600;
}

@media (max-width: 820px) {
  .login-layout {
    grid-template-columns: 1fr;
    min-height: auto;
    margin-top: 16px;
  }

  .topbar {
    border-radius: 24px;
  }
}

@media (max-width: 560px) {
  .topbar {
    padding: 16px 18px;
  }

  .login-showcase,
  .auth-card,
  .drug-lookup-card {
    padding: 22px 18px;
  }

  .app-footer {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

<style>
body {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at 88% 8%, rgba(244, 114, 182, 0.16) 0%, transparent 40%),
    radial-gradient(circle at 12% 85%, rgba(157, 23, 77, 0.08) 0%, transparent 42%),
    #f8f5f2;
}
</style>
