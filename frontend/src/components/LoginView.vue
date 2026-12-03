<script setup>
import { ref } from 'vue';

const emit = defineEmits(['authenticated']);

const username = ref('');
const password = ref('');
const submitting = ref(false);
const errorMessage = ref('');

async function handleLogin() {
  if (submitting.value) return;
  errorMessage.value = '';
  submitting.value = true;

  try {
    const res = await fetch('/api/auth/login', {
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
      errorMessage.value = data.error || 'Unable to sign in.';
      return;
    }

    password.value = '';
    emit('authenticated', data.user);
  } catch {
    errorMessage.value = 'Network error while signing in.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="login-card" aria-label="Sign in">
    <h2>Sign In</h2>
    <p class="muted">
      Sign in to access patient records and vitals readings.
    </p>

    <form class="login-form" @submit.prevent="handleLogin">
      <label>
        Username
        <input
          v-model="username"
          type="text"
          autocomplete="username"
          required
          :disabled="submitting"
        />
      </label>

      <label>
        Password
        <input
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          :disabled="submitting"
        />
      </label>

      <p v-if="errorMessage" class="error-banner" role="alert">
        {{ errorMessage }}
      </p>

      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Signing in...' : 'Sign In' }}
      </button>
    </form>

    <p class="muted login-hint">
      Default local credentials: <strong>clinician</strong> / <strong>vitals123</strong>
    </p>
  </section>
</template>
