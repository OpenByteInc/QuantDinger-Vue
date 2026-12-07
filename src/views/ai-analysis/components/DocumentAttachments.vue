<template>
  <div v-if="items.length" class="document-attachments">
    <div v-for="item in items" :key="item.id" class="document-chip" :class="{ 'document-chip--error': item.status === 'error' }">
      <button type="button" class="document-chip-open" :title="item.name + ' · ' + statusText(item)" :disabled="item.status !== 'ready'" @click="open(item)">
        <a-icon :type="item.status === 'loading' ? 'loading' : item.status === 'error' ? 'exclamation-circle' : 'file-text'" />
        <span><strong :title="item.name">{{ item.name }}</strong><small>{{ statusText(item) }}</small></span>
      </button>
      <button type="button" class="document-chip-remove" :aria-label="$t('researchComposer.remove', { name: item.name })" @click="remove(item.id)"><a-icon type="close" /></button>
    </div>
    <a-modal
      :visible="!!active"
      :width="860"
      :footer="null"
      centered
      :wrap-class-name="'document-attachment-modal' + (dark ? ' theme-dark' : '')"
      @cancel="activeId = null">
      <div slot="title" class="document-dialog-title"><a-icon type="file-text" /><span>{{ active ? active.name : '' }}</span></div>
      <template v-if="active">
        <p class="document-local-note">{{ $t('researchComposer.documentLocalNote') }}</p>
        <div class="document-selection-bar">
          <strong>{{ statusText(active) }}</strong>
          <span>{{ $t('researchComposer.documentSelectedChars', { count: selectedCharacters.toLocaleString() }) }}</span>
          <a-button size="small" @click="selectNone">{{ $t('researchComposer.documentClearSelection') }}</a-button>
        </div>
        <p v-for="warning in active.document.warnings" :key="warning" class="document-warning">{{ $t('researchComposer.' + warning) }}</p>
        <a-input v-model="search" allow-clear :placeholder="$t('researchComposer.documentSearch')" :aria-label="$t('researchComposer.documentSearch')" @change="page = 1"><a-icon slot="prefix" type="search" /></a-input>
        <div class="document-reader">
          <div class="document-part-list">
            <div v-for="chunk in visibleChunks" :key="chunk.id" class="document-part" :class="{ active: previewId === chunk.id }">
              <a-checkbox :checked="active.document.selectedIds.includes(chunk.id)" @change="toggle(chunk.id, $event.target.checked)">
                <span class="document-selection-label">{{ $t('researchComposer.documentSelectPart', { label: label(chunk) }) }}</span>
              </a-checkbox>
              <button type="button" :aria-pressed="previewId === chunk.id" @click="previewId = chunk.id"><strong>{{ label(chunk) }}</strong><small>{{ $t('researchComposer.documentChars', { count: chunk.text.length.toLocaleString() }) }}</small></button>
            </div>
            <a-empty v-if="!filteredChunks.length" :description="$t('researchComposer.empty')" :image="false" />
            <a-pagination
              v-if="filteredChunks.length > 12"
              v-model="page"
              size="small"
              simple
              :page-size="12"
              :total="filteredChunks.length" />
          </div>
          <section class="document-part-preview">
            <strong v-if="previewChunk">{{ label(previewChunk) }}</strong>
            <table v-if="previewGrid" class="document-grid">
              <thead><tr><th>#</th><th v-for="column in previewGrid.columns" :key="column">{{ column }}</th></tr></thead>
              <tbody><tr v-for="row in previewGrid.rows" :key="row.row"><th>{{ row.row }}</th><td v-for="(value, index) in row.values" :key="index" :title="value">{{ previewCell(value) }}</td></tr></tbody>
            </table>
            <pre v-else>{{ previewChunk ? previewChunk.text : '' }}</pre>
          </section>
        </div>
      </template>
    </a-modal>
  </div>
</template>

<script>
import { readLocalDocument } from './localDocuments.js'
import { DOCUMENT_LIMITS, validateDocument } from './documentChunks.mjs'
let sequence = 0
export default {
  name: 'DocumentAttachments',
  props: { items: { type: Array, default: () => [] } },
  data: () => ({ activeId: null, previewId: 0, page: 1, search: '' }),
  computed: {
    dark () { return this.$store && ['dark', 'realdark'].includes(this.$store.state.app.theme) },
    active () { return this.items.find(item => item.id === this.activeId && item.status === 'ready') },
    selectedCharacters () { return this.active ? this.active.document.chunks.filter(chunk => this.active.document.selectedIds.includes(chunk.id)).reduce((sum, chunk) => sum + chunk.text.length, 0) : 0 },
    filteredChunks () { const query = this.search.trim().toLowerCase(); return this.active ? this.active.document.chunks.filter(chunk => !query || (this.label(chunk) + '\n' + chunk.text).toLowerCase().includes(query)) : [] },
    visibleChunks () { return this.filteredChunks.slice((this.page - 1) * 12, this.page * 12) },
    previewChunk () { return this.active && this.active.document.chunks.find(chunk => chunk.id === this.previewId) },
    previewGrid () {
      if (!this.previewChunk || !['grid', 'table'].includes(this.previewChunk.kind)) return null
      const [header, ...rows] = this.previewChunk.text.split('\n').map(line => JSON.parse(line))
      return { columns: header.columns, rows }
    }
  },
  watch: {
    items (value) { if (!value.length) this.readGeneration++; for (const [id, controller] of this.controllers) if (!value.some(item => item.id === id)) controller.abort() }
  },
  created () { this.controllers = new Map(); this.readQueue = Promise.resolve(); this.readGeneration = 0 },
  beforeDestroy () { this.readGeneration++; for (const controller of this.controllers.values()) controller.abort() },
  methods: {
    previewCell (value) {
      if (typeof value !== 'string' || !value.startsWith('{')) return value
      try {
        const data = JSON.parse(value)
        if (Object.prototype.hasOwnProperty.call(data, 'value') && data.numberFormat) {
          if (/^0(?:\.[0#]+)?%$/.test(data.numberFormat) && Number.isFinite(Number(data.value))) return `${(Number(data.value) * 100).toFixed((data.numberFormat.split('.')[1] || '').replace('%', '').length)}%`
          if (/^[dmy\-/ ,]+$/i.test(data.numberFormat) && /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(data.value)) return data.value.slice(0, 10)
          return this.previewCell(data.value)
        }
        if (data.formula && Object.prototype.hasOwnProperty.call(data, 'cached')) return `${data.cached ?? '—'}\n= ${data.formula}`
      } catch (_) {}
      return value
    },
    label (chunk) {
      const t = (key, values) => this.$t('researchComposer.' + key, values)
      let text = chunk.kind === 'page'
? t('documentPage', { page: chunk.page })
: chunk.kind === 'paragraph'
? t('documentParagraph', { number: chunk.paragraph })
        : t('documentRange', { sheet: chunk.kind === 'table' ? t('documentTable', { number: chunk.table }) : chunk.sheet, start: chunk.startRow, end: chunk.endRow, columns: chunk.startColumn + '–' + chunk.endColumn })
      if (chunk.part > 1) text += ' · ' + t('documentPart', { number: chunk.part })
      return text
    },
    statusText (item) {
      if (item.status === 'loading') return this.$t('researchComposer.documentReading')
      if (item.status === 'error') return this.$t('researchComposer.documentError_' + item.error)
      return this.$t('researchComposer.documentCoverage', { selected: item.document.selectedIds.length, total: item.document.chunks.length })
    },
    open (item) { this.activeId = item.id; this.previewId = item.document.selectedIds[0] ?? 0; this.page = 1; this.search = '' },
    remove (id) { this.controllers.get(id)?.abort(); this.$emit('change', this.items.filter(item => item.id !== id)); if (this.activeId === id) this.activeId = null },
    replace (id, changes) { this.$emit('change', this.items.map(item => item.id === id ? { ...item, ...changes } : item)) },
    toggle (id, checked) {
      const selectedIds = this.active.document.selectedIds.filter(value => value !== id)
      if (checked) selectedIds.push(id)
      const total = this.active.document.chunks.filter(chunk => selectedIds.includes(chunk.id)).reduce((sum, chunk) => sum + chunk.text.length, 0)
      if (total > DOCUMENT_LIMITS.messageCharacters) { this.$message.warning(this.$t('researchComposer.documentSelectionLimit')); return }
      this.replace(this.active.id, { document: { ...this.active.document, selectedIds } })
    },
    selectNone () { this.replace(this.active.id, { document: { ...this.active.document, selectedIds: [] } }) },
    addFiles (files) {
      const generation = this.readGeneration
      const pending = this.readQueue.then(() => generation === this.readGeneration ? this.readFiles(files) : undefined)
      this.readQueue = pending.catch(() => {})
      return pending
    },
    async readFiles (files) {
      for (const file of files) {
        if (this.items.length >= DOCUMENT_LIMITS.files) { this.$message.warning(this.$t('researchComposer.documentFileLimit')); break }
        let id = ++sequence
        while (this.items.some(item => item.id === id)) id = ++sequence
        const controller = new AbortController()
        this.controllers.set(id, controller)
        this.$emit('change', [...this.items, { id, name: file.name, status: 'loading', document: null, error: '' }])
        await this.$nextTick()
        let timedOut = false
        const timer = setTimeout(() => { timedOut = true; controller.abort() }, 45000)
        try {
          validateDocument(file)
          const document = await readLocalDocument(file, controller.signal)
          if (!controller.signal.aborted) this.replace(id, { status: 'ready', document })
        } catch (error) {
          if (error.code !== 'cancelled' || timedOut) this.replace(id, { status: 'error', error: timedOut ? 'timeout' : (['tooLarge', 'empty', 'unsupported', 'tooComplex', 'noText', 'password', 'encoding'].includes(error.code) ? error.code : 'invalid') })
        } finally { clearTimeout(timer); this.controllers.delete(id) }
        await this.$nextTick()
        if (controller.signal.aborted && !timedOut) break
      }
    }
  }
}
</script>

<style lang="less">
.document-attachments { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
.document-chip { display: flex; align-items: center; min-width: 0; max-width: 100%; border: 1px solid var(--qd-border); border-radius: 8px; background: var(--qd-panel-soft); }
.document-chip-open { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--qd-text); text-align: left; cursor: pointer; }
.document-chip-open:disabled { cursor: default; }
.document-chip-open > .anticon { flex: none; font-size: 16px; color: var(--qd-text-muted); }
.document-chip-open > span { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.document-chip-open strong { min-width: 0; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 500; line-height: 20px; }
.document-chip-open small { flex: none; font-size: 12px; line-height: 20px; white-space: nowrap; color: var(--qd-text-muted); }
.document-chip-open:not(:disabled):hover, .document-chip-remove:hover { color: var(--qd-accent); }
.document-chip--error .document-chip-open { padding-top: 6px; padding-bottom: 6px; }
.document-chip--error .document-chip-open > span { flex-direction: column; gap: 0; }
.document-chip--error small { flex: auto; white-space: normal; overflow-wrap: anywhere; }
.document-chip--error small { color: var(--qd-danger, #d85a5a); }
.document-chip-remove { flex: none; width: 32px; height: 32px; margin-right: 4px; border: 0; border-radius: 6px; background: transparent; color: var(--qd-text-muted); cursor: pointer; }
.document-attachments button:focus-visible { outline: 2px solid var(--qd-accent); outline-offset: 2px; }
@media (pointer: coarse) { .document-chip-open, .document-chip-remove { min-height: 42px; } }
.document-attachment-modal {
  --doc-panel: #fff; --doc-soft: #f6f7f9; --doc-text: #27303f; --doc-muted: #6f7b8e; --doc-border: #e4e7eb;
  &.theme-dark { --doc-panel: #191919; --doc-soft: #242424; --doc-text: #e4e6e9; --doc-muted: #a3a9b2; --doc-border: #363636; }
  .ant-modal-content, .ant-modal-header { background: var(--doc-panel); color: var(--doc-text); border-radius: 14px; }
  .ant-modal-header { border-bottom: 1px solid var(--doc-border); border-radius: 14px 14px 0 0; padding: 20px 24px; }
  .ant-modal-title, .ant-modal-close { color: var(--doc-text); }
  .ant-modal-body { padding: 20px 24px 24px; }
  .ant-input, .ant-pagination-simple-pager input, .ant-btn { background: var(--doc-panel); color: var(--doc-text); border-color: var(--doc-border); }
  .ant-input-prefix, .ant-input-clear-icon, .ant-pagination, .ant-pagination a { color: var(--doc-muted); }
  .ant-checkbox-inner { background: var(--doc-panel); border-color: var(--doc-muted); }
  .ant-checkbox-checked .ant-checkbox-inner { background: var(--primary-color, #3154fa); border-color: var(--primary-color, #3154fa); }
  .document-dialog-title { display: flex; align-items: center; gap: 10px; padding-right: 26px; overflow-wrap: anywhere; }
  .document-local-note, .document-warning { margin-bottom: 12px; color: var(--doc-muted); font-size: 12px; line-height: 1.6; }
  .document-selection-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 12px; font-size: 13px; }
  .document-selection-bar > span { color: var(--doc-muted); }
  .document-selection-bar .ant-btn { margin-left: auto; }
  .document-reader { display: grid; grid-template-columns: 250px minmax(0, 1fr); margin-top: 16px; border: 1px solid var(--doc-border); border-radius: 10px; overflow: hidden; }
  .document-part-list { padding: 8px; max-height: 48vh; overflow-y: auto; border-right: 1px solid var(--doc-border); }
  .document-part { display: flex; align-items: center; gap: 8px; padding: 4px 8px; border-radius: 6px; }
  .document-part.active { background: var(--doc-soft); }
  .document-selection-label { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .document-part button { min-width: 0; flex: 1; padding: 6px 0; text-align: left; background: transparent; border: 0; color: var(--doc-text); cursor: pointer; }
  .document-part button strong { display: block; font-size: 12px; font-weight: 500; overflow-wrap: anywhere; }
  .document-part button small { color: var(--doc-muted); font-size: 11px; }
  .document-part-preview { padding: 16px; overflow: auto; max-height: 48vh; background: var(--doc-soft); min-width: 0; }
  .document-part-preview > strong { font-size: 12px; }
  .document-part-preview pre { margin: 12px 0 0; font: 12px/1.7 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--doc-text); }
  .document-grid { margin-top: 12px; width: 100%; border-collapse: collapse; font-size: 12px; color: var(--doc-text); }
  .document-grid th, .document-grid td { padding: 8px 10px; border: 1px solid var(--doc-border); text-align: left; vertical-align: top; white-space: pre; min-width: 70px; }
  .document-grid th { color: var(--doc-muted); font-weight: 500; background: var(--doc-panel); }
  .document-grid th:first-child { min-width: 38px; }
  button:focus-visible { outline: 2px solid var(--primary-color, #3154fa); outline-offset: 2px; }
  @media (max-width: 600px) {
    .ant-modal { max-width: calc(100vw - 24px); margin: 12px auto; }
    .ant-modal-body { padding: 16px; }
    .document-reader { grid-template-columns: minmax(0, 1fr); }
    .document-part-list { max-height: 22vh; border-right: 0; border-bottom: 1px solid var(--doc-border); }
    .document-part-preview { max-height: 26vh; }
  }
}
</style>
