<script setup>
import { ref } from 'vue'

const props = defineProps({
  source: { type: String, default: 'site' },
  heading: { type: String, default: 'Get notified' },
  blurb: { type: String, default: 'Leave your email and we\u2019ll let you know when the book ships.' }
})

// Inlined at build time from SUPABASE_URL/SUPABASE_ANON_KEY (see config.mjs
// vite.define). Empty → the site isn't wired to Supabase yet, so the form
// falls back to a plain mailto instead of shipping a dead control.
const SUPA_URL = typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : ''
const SUPA_KEY = typeof __SUPABASE_ANON_KEY__ !== 'undefined' ? __SUPABASE_ANON_KEY__ : ''
const configured = !!(SUPA_URL && SUPA_KEY)
const MAILTO = 'mailto:globalwarmingheretic@gmail.com?subject=' +
  encodeURIComponent('Notify me when Global Warming Heresy ships')

const email = ref('')
const state = ref('idle') // idle | sending | done | error
const errorMsg = ref('')

let client
async function submit() {
  const addr = email.value.trim()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
    errorMsg.value = 'Please enter a valid email address.'
    return
  }
  if (!configured) {
    window.location.href = MAILTO
    return
  }
  state.value = 'sending'
  errorMsg.value = ''
  client ??= (await import('@supabase/supabase-js')).createClient(SUPA_URL, SUPA_KEY)
  const { error } = await client.from('notify_signups').insert({ email: addr, source: props.source })
  // 23505 = pk collision → already on the list, which is still a success.
  if (error && error.code !== '23505') {
    state.value = 'error'
    errorMsg.value = 'Something went wrong — please try again.'
    return
  }
  state.value = 'done'
}
</script>

<template>
  <section class="notify-card">
    <h2 class="notify-heading">{{ heading }}</h2>
    <p class="notify-blurb">{{ blurb }}</p>

    <p v-if="state === 'done'" class="notify-done">You're on the list — we'll be in touch.</p>

    <form v-else class="notify-row" @submit.prevent="submit">
      <input
        v-model="email"
        type="email"
        name="email"
        autocomplete="email"
        placeholder="you@example.com"
        :disabled="state === 'sending'"
        required
      />
      <button type="submit" class="notify-btn" :disabled="state === 'sending'">
        {{ state === 'sending' ? 'Joining…' : 'Notify me' }}
      </button>
    </form>

    <p v-if="errorMsg" class="notify-error">{{ errorMsg }}</p>
    <p v-if="!configured && state !== 'done'" class="notify-note">
      This opens your mail app — just hit send.
    </p>
  </section>
</template>

<style scoped>
.notify-card {
  margin: 3rem auto 1.5rem;
  max-width: 34rem;
  padding: 1.75rem 2rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  text-align: center;
}
.notify-heading {
  margin: 0 0 0.5rem;
  border: none;
  padding: 0;
  font-family: var(--vp-font-family-serif, inherit);
  color: var(--vp-c-brand-1);
}
.notify-blurb {
  margin: 0 0 1.25rem;
  color: var(--vp-c-text-2);
}
.notify-row {
  display: flex;
  gap: 0.75rem;
}
.notify-row input {
  flex: 1;
  min-width: 0;
  padding: 0.6rem 0.9rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 15px;
}
.notify-row input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}
.notify-btn {
  padding: 0.6rem 1.4rem;
  border: none;
  border-radius: 20px;
  background: var(--vp-c-brand-1);
  color: var(--vp-c-bg);
  font-weight: 600;
  font-size: 15px;
  cursor: pointer;
  white-space: nowrap;
}
.notify-btn:hover:not(:disabled) {
  background: var(--vp-c-brand-2, var(--vp-c-brand-1));
}
.notify-btn:disabled {
  opacity: 0.6;
  cursor: default;
}
.notify-done {
  margin: 0.25rem 0 0;
  color: var(--vp-c-brand-1);
  font-weight: 600;
}
.notify-error {
  margin: 0.5rem 0 0;
  color: #c0442a;
  font-size: 14px;
}
.notify-note {
  margin: 0.5rem 0 0;
  color: var(--vp-c-text-3);
  font-size: 13px;
}
@media (max-width: 480px) {
  .notify-row { flex-direction: column; }
}
</style>
