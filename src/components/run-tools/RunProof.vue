<template>
  <details class="run-proof">
    <summary>
      <strong>{{ $t('runTools.integrity') }}</strong>
      <span role="status" :class="{ ok: verified, bad: ['mismatch', 'changedHistory'].includes(status) }">{{ t(status) }}</span>
      <code dir="ltr">SHA-256 · {{ frame.proof.digest.slice(0, 12) }}…</code>
    </summary>
    <div class="proof-body">
      <p>{{ $t('runTools.proofNote') }}</p>
      <p v-if="frame.trades">{{ $t('runTools.tradeProofNote') }}</p>
      <dl>
        <dt>{{ $t('runTools.asOf') }} · UTC</dt><dd><bdi>{{ frame.asOf }}</bdi></dd>
        <dt>{{ $t('runTools.frameDigest') }}</dt><dd><code dir="ltr">{{ frame.proof.digest }}</code></dd>
        <template v-if="frame.proof.head">
          <dt>{{ $t('runTools.tradeDigest') }} · {{ frame.trades.length }}</dt><dd><code dir="ltr">{{ frame.proof.head }}</code></dd>
        </template>
      </dl>
      <div class="proof-buttons">
        <button type="button" @click="download">{{ $t('runTools.saveProof') }}</button>
        <template v-if="frame.trades">
          <button type="button" :disabled="['loading', 'verifyUnavailable', 'mismatch'].includes(status) || checking" @click="$refs.upload.click()">{{ $t('runTools.compareProof') }}</button>
          <label hidden for="run-proof-upload">
            {{ $t('runTools.compareProof') }}
            <input id="run-proof-upload" ref="upload" type="file" accept=".json,application/json" @change="compare">
          </label>
        </template>
      </div>
      <p v-if="comparison" role="status" :class="{ ok: comparison === 'sameHistory', bad: ['changedHistory', 'invalidProof'].includes(comparison) }">{{ t(comparison) }}</p>
    </div>
  </details>
</template>

<script>
import { verifyVisit, compareFrame } from './verifyFrame'

export default {
  name: 'RunProof',
  props: { frame: { type: Object, required: true } },
  data () { return { status: 'loading', comparison: '', checking: false } },
  computed: {
    verified () { return ['verified', 'recorded', 'sameHistory'].includes(this.status) }
  },
  watch: {
    frame: {
      immediate: true,
      async handler (frame) {
        this.status = 'loading'
        this.comparison = ''
        this.checking = false
        if (!globalThis.crypto?.subtle) {
          this.status = 'verifyUnavailable'
          return
        }
        try {
          const result = await verifyVisit(frame, this.$route.params.token, () => frame === this.frame)
          if (frame === this.frame) this.status = result
        } catch {
          if (frame === this.frame) this.status = 'mismatch'
        }
      }
    }
  },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    download () {
      const url = URL.createObjectURL(new Blob([JSON.stringify(this.frame)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'QuantDinger-' + this.frame.proof.digest.slice(0, 16) + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    async compare (event) {
      const file = event.target.files[0]
      if (!file) return
      event.target.value = ''
      const frame = this.frame
      this.checking = true
      this.comparison = 'loading'
      try {
        const result = await compareFrame(JSON.parse(await file.text()), frame)
        if (frame === this.frame) this.comparison = result
      } catch {
        if (frame === this.frame) this.comparison = 'invalidProof'
      } finally {
        if (frame === this.frame) this.checking = false
      }
    }
  }
}
</script>

<style scoped>
.run-proof { margin-block: 18px; background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 16px; font-size: 13px; }
.run-proof summary { padding: 18px var(--gutter); cursor: pointer; line-height: 1.8; }
.run-proof summary strong { font-size: 15px; }
.run-proof summary span, .run-proof summary code { margin-inline-start: 12px; }
.run-proof summary code, .run-proof p, .run-proof dt { color: var(--muted); }
.proof-body { border-top: 1px solid var(--line); margin-inline: var(--gutter); padding-block: 16px 20px; }
.run-proof p { margin: 0; line-height: 1.75; }
.run-proof dl { margin: 16px 0; display: grid; grid-template-columns: minmax(125px, 20%) 1fr; gap: 10px 18px; }
.run-proof dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.run-proof code { color: inherit; font-size: 12px; background: none; }
.proof-buttons { display: flex; gap: 10px; flex-wrap: wrap; }
.proof-buttons button { font: inherit; font-weight: 550; padding: 8px 14px; min-height: 38px; cursor: pointer; color: var(--text); background: var(--chip); border: 1px solid var(--line); border-radius: 9px; }
.proof-buttons button:disabled { opacity: .65; cursor: default; }
.run-proof :focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.proof-buttons + p { margin-top: 12px; }
.run-proof .ok { color: var(--up); }
.run-proof .bad { color: var(--down); }
@media (max-width: 680px) {
  .run-proof dl { grid-template-columns: 1fr; gap: 5px; }
  .run-proof dd { margin-bottom: 8px; }
  .run-proof summary code { display: block; margin-inline-start: 0; }
}
</style>
