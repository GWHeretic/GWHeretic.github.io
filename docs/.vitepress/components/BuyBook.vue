<script setup>
import { ref } from 'vue'
import { withBase } from 'vitepress'
import { bookstore } from '../bookstore.config.mjs'

const selected = ref(bookstore.formats[0]?.key ?? null)
const busy = ref(false)
const error = ref('')

const current = () => bookstore.formats.find(f => f.key === selected.value)

const buy = async () => {
  const fmt = current()
  if (!fmt) return
  error.value = ''

  // Mode 1: Supabase create-checkout edge function.
  if (bookstore.checkoutFunctionUrl) {
    busy.value = true
    try {
      const res = await fetch(bookstore.checkoutFunctionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lookup_key: fmt.lookup_key,
          // Client supplies its own return URLs so the same function
          // works from dev (localhost:5173/GWHeretic/) and production.
          success_url: `${location.origin}${withBase('/thanks')}`,
          cancel_url: `${location.origin}${withBase('/buy')}`,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || `HTTP ${res.status}`)
      location.href = data.url
      return
    } catch (e) {
      error.value = `Checkout failed — ${e.message}. Please try again.`
      busy.value = false
    }
    return
  }

  // Mode 2: Stripe Payment Link — no backend needed.
  if (fmt.paymentLink) {
    location.href = fmt.paymentLink
  }
}

const canBuy = () => {
  const fmt = current()
  return !!(fmt && (bookstore.checkoutFunctionUrl || fmt.paymentLink))
}
</script>

<template>
  <div class="buybook">
    <div class="cover">
      <img :src="withBase('/images/cover-front.jpg')" alt="Global Warming Heresy — book cover" />
    </div>
    <div class="panel">
      <div class="formats">
        <button
          v-for="fmt in bookstore.formats"
          :key="fmt.key"
          class="format"
          :class="{ active: selected === fmt.key }"
          @click="selected = fmt.key"
        >
          <span class="fmt-name">{{ fmt.name }}</span>
          <span class="fmt-price">{{ fmt.price }}</span>
          <span class="fmt-note">{{ fmt.note }}</span>
        </button>
      </div>

      <button class="buy-btn" :disabled="busy || !canBuy()" @click="buy">
        {{ busy ? 'Redirecting to checkout…' : canBuy() ? `Buy ${current()?.name ?? ''}` : 'Available soon' }}
      </button>
      <p v-if="error" class="error">{{ error }}</p>
      <p class="secure">Secure checkout by Stripe.</p>

      <div v-if="bookstore.alsoAvailable.length" class="also">
        Also available from
        <template v-for="(s, i) in bookstore.alsoAvailable" :key="s.name">
          <a :href="s.url" target="_blank" rel="noopener">{{ s.name }}</a><span v-if="i < bookstore.alsoAvailable.length - 1">, </span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.buybook {
  display: grid;
  grid-template-columns: minmax(0, 260px) 1fr;
  gap: 2rem;
  margin: 1.5rem 0;
}
@media (max-width: 640px) {
  .buybook { grid-template-columns: 1fr; }
  .cover { max-width: 240px; margin: 0 auto; }
}
.cover img {
  border-radius: 8px;
  box-shadow: 0 8px 30px rgba(0,0,0,0.25);
}
.formats {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.format {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas: 'name price' 'note note';
  gap: 0 0.75rem;
  text-align: left;
  padding: 0.9rem 1.1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.format.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}
.fmt-name { grid-area: name; font-weight: 600; }
.fmt-price { grid-area: price; font-weight: 700; color: var(--vp-c-brand-1); }
.fmt-note { grid-area: note; font-size: 0.85rem; color: var(--vp-c-text-2); margin-top: 0.2rem; }

.buy-btn {
  margin-top: 1.25rem;
  width: 100%;
  padding: 0.9rem;
  border: none;
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  color: #fff;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: filter 0.2s ease, transform 0.2s ease;
}
.buy-btn:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.buy-btn:disabled { opacity: 0.55; cursor: default; }
.error { color: var(--vp-c-danger-1, #c0392b); font-size: 0.9rem; }
.secure { font-size: 0.8rem; color: var(--vp-c-text-3); text-align: center; }
.also { margin-top: 1rem; font-size: 0.9rem; color: var(--vp-c-text-2); }
</style>
