<template>
  <div class="pasted-text-cards" :class="{ 'pasted-text-cards--sent': !removable }">
    <div v-for="(item, index) in items" :key="index" class="pasted-text-card">
      <button type="button" class="pasted-text-open" :title="item.name + ' · ' + $t('researchComposer.documentChars', { count: item.text.length.toLocaleString() })" :aria-label="$t('researchComposer.previewText', { name: item.name })" @click="preview = item">
        <a-icon type="file-text" />
        <span class="pasted-text-label"><strong>{{ item.name }}</strong><small>{{ item.format || 'TXT' }}<template v-if="item.coverage"> · {{ $t('researchComposer.documentCoverage', item.coverage) }}</template></small></span>
      </button>
      <button v-if="removable" type="button" class="pasted-text-remove" :aria-label="$t('researchComposer.remove', { name: item.name })" @click="$emit('remove', index)"><a-icon type="close" /></button>
    </div>
    <a-modal
      :visible="!!preview"
      :title="preview ? preview.name : ''"
      :footer="null"
      :width="720"
      :wrap-class-name="'document-attachment-modal' + (dark ? ' theme-dark' : '')"
      @cancel="preview = null">
      <pre class="pasted-text-preview">{{ preview ? preview.text : '' }}</pre>
    </a-modal>
  </div>
</template>

<script>
export default {
  name: 'PastedTextCards',
  props: { items: { type: Array, default: () => [] }, removable: Boolean },
  computed: { dark () { return this.$store && ['dark', 'realdark'].includes(this.$store.state.app.theme) } },
  data: () => ({ preview: null })
}
</script>

<style lang="less" scoped>
.pasted-text-cards { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
.pasted-text-cards--sent { margin-bottom: 8px; }
.pasted-text-card { display: flex; align-items: center; min-width: 0; max-width: 100%; border: 1px solid var(--qd-border); border-radius: 8px; background: var(--qd-panel-soft); color: var(--qd-text); }
.pasted-text-open { display: flex; align-items: center; gap: 8px; min-width: 0; height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.pasted-text-open > .anticon { flex: none; font-size: 16px; color: var(--qd-text-muted); }
.pasted-text-label { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.pasted-text-open strong { min-width: 0; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 500; line-height: 20px; }
.pasted-text-open small { flex: none; color: var(--qd-text-muted); font-size: 12px; line-height: 20px; white-space: nowrap; }
.pasted-text-remove { flex: none; width: 32px; height: 32px; margin-right: 4px; border: 0; border-radius: 6px; background: transparent; color: var(--qd-text-muted); cursor: pointer; }
button:hover { color: var(--qd-accent); }
button:focus-visible { outline: 2px solid var(--qd-accent); outline-offset: 2px; }
@media (pointer: coarse) { .pasted-text-open, .pasted-text-remove { min-height: 42px; } }
.pasted-text-preview { max-height: 60vh; overflow: auto; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; line-height: 1.7; color: var(--doc-text); }
</style>
