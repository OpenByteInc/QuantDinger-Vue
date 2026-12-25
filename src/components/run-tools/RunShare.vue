<template>
  <span class="run-link">
    <a-button icon="share-alt" @click="open">{{ $t('runTools.share') }}</a-button>
    <a-modal
      :visible="visible"
      :title="$t('runTools.share')"
      :width="580"
      :wrap-class-name="dark ? 'theme-dark' : ''"
      centered
      :mask-closable="!busy"
      :body-style="{ maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' }"
      @cancel="clear">
      <a-spin :spinning="busy">
        <a-alert v-if="notice && !loaded" type="warning" show-icon :message="notice" />
        <template v-else-if="loaded">
          <div v-if="active" class="rs-current">
            <p class="rs-status">{{ $t('runTools.active') }} {{ expiresAt ? new Date(expiresAt).toLocaleString() : '' }}</p>
            <div v-if="link" class="rs-actions">
              <a-input ref="link" readonly :value="link" :aria-label="$t('runTools.link')" @focus="$event.target.select()" />
              <a-button icon="copy" @click="copy">{{ $t('runTools.copy') }}</a-button>
              <a :href="link" target="_blank" rel="noopener noreferrer">{{ $t('runTools.preview') }}</a>
            </div>
            <p v-else class="rs-muted">{{ $t('runTools.linkUnavailable') }}</p>
          </div>
          <p class="rs-muted">{{ $t('runTools.scope') }}</p>
          <div class="rs-all">
            <a-checkbox :checked="allSelected" :indeterminate="fields.length > 0 && !allSelected" :disabled="busy" @change="toggleAll">
              {{ t(allSelected ? 'clearAll' : 'selectAll') }}
            </a-checkbox>
            <span>{{ fields.length }} / {{ available.length }}</span>
          </div>
          <div class="rs-grid rs-options">
            <a-checkbox
              v-for="key in available"
              :key="key"
              :checked="fields.includes(key)"
              :disabled="busy || unavailable(key)"
              @change="toggle(key)">{{ t(key) }}<bdi v-if="key === 'author' && byline" class="rs-author">{{ byline.name }}</bdi></a-checkbox>
          </div>
          <p v-if="!fields.includes('capital')" class="rs-muted">{{ $t('runTools.hide') }}</p>
          <p v-if="unavailable('tradeDetails') && fields.includes('trades')" class="rs-muted">{{ $t('runTools.detailsHint') }}</p>
          <p v-if="ai && fields.includes('decisions')" class="rs-muted">{{ $t('runTools.analysisHint') }}</p>
          <div class="rs-grid rs-time">
            <div>{{ $t('runTools.delay') }}
              <a-select v-model="delay" :disabled="busy" :aria-label="$t('runTools.delay')">
                <a-select-option v-for="n in [0,15,60,1440]" :key="n" :value="n" :disabled="n === 1440 && days === 1">{{ n ? n + ' ' + $t('runTools.min') : $t('runTools.now') }}</a-select-option>
              </a-select>
            </div>
            <div>{{ $t('runTools.expiry') }}
              <a-select v-model="days" :disabled="busy" :aria-label="$t('runTools.expiry')">
                <a-select-option v-for="n in [0,1,7,30,90]" :key="n" :value="n" :disabled="n === 1 && delay === 1440">{{ n ? n + ' ' + $t('runTools.days') : $t('runTools.manual') }}</a-select-option>
              </a-select>
            </div>
          </div>
          <div v-if="notice" role="status">{{ notice }}</div>
        </template>
        <div v-else class="rs-muted">{{ $t('runTools.loading') }}</div>
      </a-spin>
      <div slot="footer" class="rs-actions">
        <a-button v-if="active" type="danger" ghost :disabled="busy" @click="confirmAction('delete')">{{ $t('runTools.revoke') }}</a-button>
        <a-button v-if="active" :disabled="busy || !fields.length" @click="confirmAction('post')">{{ $t('runTools.rotate') }}</a-button>
        <a-button v-else @click="clear">{{ $t('runTools.close') }}</a-button>
        <a-button v-if="!loaded" type="primary" :loading="busy" @click="save('get')">{{ $t('runTools.retry') }}</a-button>
        <a-button v-else type="primary" :loading="busy" :disabled="!fields.length" @click="save(active ? 'put' : 'post')">{{ t(active ? 'save' : 'generate') }}</a-button>
      </div>
    </a-modal>
  </span>
</template>

<script>
import { callRun, shareLink } from './client'

export default {
  name: 'RunShare',
  props: { strategyId: { type: [Number, String], required: true }, ai: Boolean, dark: Boolean },
  data () {
    return { visible: false, byline: null, fields: [], delay: 0, days: 0, link: '', notice: '', busy: false, loaded: false, expiresAt: null, active: false, generation: 0 }
  },
  computed: {
    allSelected () { return this.available.every(key => this.fields.includes(key)) },
    available () {
      const base = ['name', 'returnPct', 'curve', 'drawdown', 'stats', 'positions', 'trades', 'capital', 'pnl', 'tradeDetails', 'positionDetails']
      if (this.byline || this.fields.includes('author')) base.unshift('author')
      return this.ai ? base.concat(['summary', 'decisions', 'model', 'settings', 'decisionDetails']) : base
    }
  },
  watch: {
    fields (v) {
      const visible = v.filter(k => !this.unavailable(k, v))
      if (visible.length !== v.length) this.fields = visible
    }
  },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    unavailable (key, fields = this.fields) {
      if (key === 'positionDetails') return !['capital', 'pnl', 'positions'].every(k => fields.includes(k))
      if (key === 'decisionDetails') return !['decisions', 'capital', 'pnl', 'positions', 'trades', 'positionDetails', 'tradeDetails'].every(k => fields.includes(k))
      if (key === 'tradeDetails') return !['capital', 'pnl', 'trades'].every(k => fields.includes(k))
      return key === 'pnl' && !fields.includes('capital')
    },
    toggleAll () {
      if (!this.busy) this.fields = this.allSelected ? [] : [...this.available]
    },
    toggle (key) {
      this.fields = this.fields.includes(key) ? this.fields.filter(k => k !== key) : [...this.fields, key]
    },
    clear () {
      this.visible = false
      this.generation++
      this.busy = this.active = this.loaded = false
      this.notice = this.link = ''
      this.fields = []
      this.byline = null
      this.days = this.delay = 0
    },
    open () {
      this.clear()
      this.visible = true
      return this.save('get')
    },
    async copy () {
      try {
        await navigator.clipboard.writeText(this.link)
        this.notice = this.$t('runTools.copied')
      } catch {
        this.$refs.link.select()
        this.notice = this.$t('runTools.copyHint')
      }
    },
    confirmAction (method) {
      if (!window.confirm(this.$t('runTools.invalidate'))) return
      return this.save(method)
    },
    async save (method) {
      if (this.busy) return
      const current = ++this.generation
      this.notice = ''
      this.busy = true
      try {
        const data = await callRun('strategies/' + this.strategyId + '/share', method,
          ['post', 'put'].includes(method) ? { fields: this.fields, delay: this.delay, days: this.days } : undefined)
        if (current !== this.generation) return
        this.loaded = true
        this.active = data.active
        if (method === 'get') this.byline = data.byline || null
        this.fields = (data.fields || ['author', 'returnPct', 'curve', 'drawdown']).filter(k => this.available.includes(k))
        this.delay = data.delay || 0
        this.days = data.days || 0
        this.expiresAt = data.expiresAt
        if (data.token) this.link = shareLink(data.token)
        if (!data.active) this.link = ''
        this.notice = method === 'get' ? '' : this.t(method === 'delete' ? 'revoked' : 'saved')
      } catch {
        if (current === this.generation) this.notice = this.$t('runTools.error')
      } finally {
        if (current === this.generation) this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.run-link { display: inline-flex; }
.rs-current { margin-bottom: 14px; padding: 12px; background: var(--qd-surface-subtle); border: 1px solid var(--qd-border); border-radius: var(--qd-radius-sm); }
.rs-current .rs-status { margin-bottom: 8px; font-size: 13px; color: var(--qd-heading); font-weight: 600; }
.rs-current .rs-status::before { content: ''; display: inline-block; vertical-align: middle; width: 7px; height: 7px; background: var(--qd-positive); border-radius: 50%; margin-inline-end: 7px; }
.rs-current .rs-actions a { color: var(--qd-text); text-decoration: underline; text-underline-offset: 3px; }
.rs-current .rs-actions .ant-input { color: var(--qd-text); background: var(--qd-surface); border-color: var(--qd-border-strong); }
.rs-all .ant-checkbox-wrapper, .rs-options .ant-checkbox-wrapper { color: var(--qd-text); display: inline-flex; align-items: flex-start; min-width: 0; overflow-wrap: anywhere; }
.rs-all .ant-checkbox-wrapper { color: var(--qd-heading); font-weight: 600; }
.rs-options .ant-checkbox-wrapper-disabled { color: var(--qd-text-muted); }
.rs-options ::v-deep .ant-checkbox-disabled + span { color: var(--qd-text-muted); }
.rs-options ::v-deep .ant-checkbox, .rs-all ::v-deep .ant-checkbox { flex: none; top: 3px; }
.rs-all, .rs-time { color: var(--qd-text-secondary); }
.rs-muted { color: var(--qd-text-secondary); line-height: 1.65; margin-bottom: 12px; font-size: 13px; }
.rs-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; margin: 16px 0; }
.rs-grid .ant-checkbox-wrapper { margin: 0; line-height: 1.6; }
.rs-time { margin-bottom: 0; padding-block: 14px 0; font-size: 13px; border-top: 1px solid var(--qd-border); }
.rs-time .ant-select { width: 100%; margin-top: 6px; }
.rs-actions { display: flex; gap: 8px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }
.rs-actions .ant-input { flex: 1; min-width: 110px; }
.rs-actions .ant-btn { margin: 0; }
.rs-actions .ant-btn-danger { margin-inline-end: auto; }
.rs-grid > div { min-width: 0; }
@media (max-width: 480px) { .rs-time { grid-template-columns: minmax(0, 1fr); } }
.rs-all { display: flex; justify-content: space-between; align-items: center; padding-block: 4px 12px; border-bottom: 1px solid var(--qd-border); }
.rs-all > span { color: var(--qd-text-secondary); font-size: 13px; font-variant-numeric: tabular-nums; }
.rs-author { display: block; font-size: 12px; color: var(--qd-text-secondary); overflow-wrap: anywhere; }
</style>
