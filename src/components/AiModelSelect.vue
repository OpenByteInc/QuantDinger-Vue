<template>
  <div class="ai-model-select">
    <a-popover v-model="open" trigger="click" placement="topLeft" overlay-class-name="ai-model-menu" @visibleChange="onVisibleChange">
      <template slot="content">
        <section class="ai-model-menu__content" role="dialog" :aria-label="$t('aiToken.chooseModel')" @keydown.esc.stop="closeMenu">
          <a-input v-model="search" allow-clear :placeholder="$t('aiToken.searchModels')" :aria-label="$t('aiToken.searchModels')"><a-icon slot="prefix" type="search" /></a-input>
          <div class="ai-model-menu__list">
            <div v-for="item in filteredModels" :key="item.id" class="ai-model-menu__item" :class="{ 'is-selected': item.id === value }">
              <button type="button" class="ai-model-menu__choice" :aria-pressed="item.id === value" :title="item.id" @click="selectModel(item.id)">
                <AiModelLogo :model="item.id" /><span class="ai-model-menu__name">{{ modelName(item.id) }}</span><a-icon type="check" :class="{ 'is-hidden': item.id !== value }" />
              </button>
              <button type="button" class="ai-model-menu__detail" :aria-expanded="detailId === item.id" @click="detailId = detailId === item.id ? '' : item.id">{{ $t('aiToken.modelDetails') }}</button>
              <div v-if="detailId === item.id" class="ai-model-menu__rates">
                <code>{{ item.id }}</code>
                <span v-if="!billed">{{ $t('aiToken.free') }}</span>
                <template v-else>
                  <span>{{ $t('aiToken.rateUnit') }}</span>
                  <div v-for="bucket in buckets" :key="bucket"><span>{{ $t('aiToken.' + bucket) }}</span><strong>{{ formatRate((item.rates || {})[bucket]) }}</strong></div>
                </template>
              </div>
            </div>
            <p v-if="!filteredModels.length" class="ai-model-menu__empty">{{ $t('aiToken.noMatchingModels') }}</p>
          </div>
          <div v-if="allowReasoning && capability" class="ai-model-menu__reasoning">
            <div class="ai-model-menu__reasoning-title">
              <span>{{ $t(capability.mode === 'effort' ? 'aiToken.reasoningEffort' : 'aiToken.thinkingMode') }}</span>
              <a-tooltip :title="$t('aiToken.reasoningHelp')"><a-icon type="info-circle" tabindex="0" :aria-label="$t('aiToken.reasoningHelp')" /></a-tooltip>
            </div>
            <div class="ai-model-menu__options" role="group" :aria-label="$t('aiToken.thinkingMode')">
              <button
                v-for="option in reasoningOptions"
                :key="option || 'default'"
                type="button"
                :aria-pressed="reasoning === option"
                :class="{ active: reasoning === option }"
                @click="$emit('update:reasoning', option)">{{ $t('aiToken.effort_' + (option || 'default')) }}</button>
            </div>
          </div>
        </section>
      </template>
      <span class="ai-model-select__anchor"><button
        ref="trigger"
        type="button"
        class="ai-model-select__trigger"
        :disabled="disabled || loading || !models.length"
        :aria-label="$t('aiToken.chooseModel')"
        aria-haspopup="dialog"
        :aria-expanded="open">
        <a-icon v-if="loading" type="loading" spin />
        <AiModelLogo v-else :model="value" />
        <span class="ai-model-select__name">{{ modelName(value) || $t('aiToken.systemModel') }}</span>
        <span v-if="allowReasoning && capability && reasoning" class="ai-model-select__effort">· {{ $t('aiToken.effort_' + reasoning) }}</span>
        <a-icon type="down" class="ai-model-select__chevron" />
      </button></span>
    </a-popover>
    <a-button v-if="error" size="small" :disabled="disabled" @click="load">{{ $t('aiToken.modelsRetry') }}</a-button>
    <span v-else-if="!loading && !models.length" class="model-note">{{ $t('aiToken.modelsEmpty') }}</span>
  </div>
</template>

<script>
import { loadPersonalAiModels } from '@/api/aiTokenBilling'
import AiModelLogo from '@/components/AiModelLogo.vue'
import { modelPreferenceVersion, rememberAiModel, resolveAiModel } from '@/utils/aiModelPreference.mjs'

export default {
  name: 'AiModelSelect',
  components: { AiModelLogo },
  props: { value: { type: String, default: '' }, disabled: Boolean, allowReasoning: Boolean, reasoning: { type: String, default: '' } },
  data: () => ({ models: [], loading: false, error: false, billed: false, open: false, search: '', detailId: '', buckets: ['input', 'output', 'cache_read', 'cache_write'] }),
  computed: {
    userId () { return this.$store.state.user.info?.id },
    preferenceVersion () { return modelPreferenceVersion.value },
    selected () { return this.models.find(item => item.id === this.value) },
    capability () { return this.selected && this.selected.reasoning },
    reasoningOptions () { return ['', ...((this.capability && this.capability.options) || [])] },
    filteredModels () {
      const query = this.search.trim().toLowerCase()
      return this.models.filter(item => `${item.id} ${this.modelName(item.id)}`.toLowerCase().includes(query))
    },
    rateHint () {
      if (!this.billed) return this.$t('aiToken.free')
      const rates = (this.selected && this.selected.rates) || {}
      return this.$t('aiToken.modelRates', {
        input: this.formatRate(rates.input),
output: this.formatRate(rates.output),
        read: this.formatRate(rates.cache_read),
write: this.formatRate(rates.cache_write)
      })
    }
  },
  watch: {
    value () { this.$emit('update:reasoning', '') },
    disabled (value) {
      if (value) this.open = false
      else this.restoreModel()
    },
    userId (id) {
      this.open = false
      this.models = []
      this.$emit('input', '')
      if (id) this.load()
    },
    preferenceVersion () { this.restoreModel() }
  },
  mounted () { this.load() },
  activated () { this.restoreModel() },
  methods: {
    modelName (id) {
      return String(id || '').split('/').pop().split('-').map(part => {
        const names = { gpt: 'GPT', claude: 'Claude', deepseek: 'DeepSeek', qwen: 'Qwen', glm: 'GLM', kimi: 'Kimi', grok: 'Grok', oai: 'OAI' }
        return names[part.toLowerCase()] || (part ? part[0].toUpperCase() + part.slice(1) : '')
      }).join(' ')
    },
    selectModel (id) {
      if (this.disabled || !this.models.some(item => item.id === id)) return
      this.$emit('input', id)
      rememberAiModel(this.userId, id)
    },
    restoreModel () {
      if (!this.disabled && this.models.length) {
        const id = resolveAiModel(this.userId, this.models, this.value)
        if (id && id !== this.value) this.$emit('input', id)
      }
    },
    closeMenu () { this.open = false; this.$refs.trigger.focus() },
    onVisibleChange (visible) { if (this.disabled || this.loading || !this.models.length) this.open = false; else if (visible) this.search = '' },
    formatRate (value) {
      if (value === null || value === undefined || String(value).trim() === '') return '—'
      const amount = Number(value)
      if (!Number.isFinite(amount)) return '—'
      return amount.toLocaleString(this.$i18n.locale, { maximumFractionDigits: 6 })
    },
    async load () {
      const userId = this.userId
      this.loading = true
      this.error = false
      try {
        const response = await loadPersonalAiModels()
        if (userId !== this.userId) return
        if (!response || response.code !== 1) throw new Error('models_unavailable')
        this.models = response.data.models || []
        this.billed = response.data.billing_enabled
        const id = resolveAiModel(userId, this.models, this.value, response.data.default_model)
        if (id !== this.value) this.$emit('input', id)
      } catch (_) {
        if (userId === this.userId) this.error = true
      } finally {
        if (userId === this.userId) this.loading = false
      }
    }
  }
}
</script>

<style scoped lang="less">
.ai-model-select { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; max-width: 100%; color: inherit; font-size: 13px; }
.ai-model-select__trigger {
  display: inline-flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; height: 34px; padding: 0 10px;
  color: inherit; background: transparent; border: 0; border-radius: 9px; cursor: pointer; font: inherit;
  &:hover:not(:disabled), &[aria-expanded='true'] { background: rgba(127, 127, 127, 0.12); }
  &:disabled { opacity: .55; cursor: default; }
  &:focus-visible { outline: 2px solid var(--primary-color, #52c41a); outline-offset: 2px; }
  > .anticon { flex-shrink: 0; }
}
.ai-model-select__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ai-model-select__anchor { display: inline-flex; min-width: 0; max-width: 100%; }
.ai-model-select__effort { white-space: nowrap; opacity: .65; }
.ai-model-select__chevron { font-size: 10px; opacity: .65; }
.model-note { font-size: 12px; }
</style>

<style lang="less">
.ai-model-menu {
  --am-surface: #fff; --am-text: #1f2937; --am-muted: #667085; --am-border: #e5e7eb; --am-hover: #f3f4f6;
  max-width: calc(100vw - 24px);
  .ant-popover-inner { background: var(--am-surface) !important; border-radius: 16px; border: 1px solid var(--am-border); box-shadow: 0 12px 36px rgba(0,0,0,.14); }
  .ant-popover-inner-content { padding: 10px; color: var(--am-text); }
  .ant-popover-arrow { display: none; }
  &__content { width: 330px; max-width: calc(100vw - 48px); font-size: 13px; }
  &__content .ant-input { background: var(--am-surface); color: var(--am-text); border-color: var(--am-border); border-radius: 8px; }
  &__list { max-height: ~"min(320px, 38dvh)"; overflow-y: auto; overscroll-behavior: contain; margin-top: 8px; }
  &__item { display: flex; flex-wrap: wrap; align-items: center; border-radius: 9px; margin: 2px 0; }
  &__item:hover, &__item.is-selected { background: var(--am-hover); }
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--primary-color, #52c41a); outline-offset: -2px; }
  &__choice { flex: 1; min-width: 0; display: flex; gap: 10px; align-items: center; text-align: left; padding: 11px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--am-text); }
  &__name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  &__choice > .anticon { color: var(--primary-color, #52c41a); flex-shrink: 0; }
  .is-hidden { visibility: hidden; }
  &__detail { flex-shrink: 0; padding: 4px 8px; margin-right: 6px; border: 1px solid var(--am-border); border-radius: 12px; color: var(--am-muted); background: transparent; font-size: 11px !important; }
  &__rates { flex-basis: 100%; display: grid; gap: 5px; padding: 6px 12px 12px 30px; color: var(--am-muted); font-size: 12px; }
  &__rates code { overflow-wrap: anywhere; color: var(--am-text); }
  &__rates > div { display: flex; justify-content: space-between; gap: 16px; }
  &__rates strong { color: var(--am-text); font-weight: 500; font-variant-numeric: tabular-nums; }
  &__empty { padding: 16px 8px; color: var(--am-muted); }
  &__reasoning { margin-top: 8px; border-top: 1px solid var(--am-border); padding-top: 10px; }
  &__reasoning-title { display: flex; gap: 8px; align-items: center; padding: 0 4px 8px; color: var(--am-muted); font-size: 12px; }
  &__options { display: flex; flex-wrap: wrap; gap: 4px; }
  &__options button { flex: 1 0 auto; min-height: 32px; padding: 4px 10px; border: 0; border-radius: 8px; color: var(--am-muted); background: transparent; }
  &__options button.active { background: var(--am-text); color: var(--am-surface); }
}
body.dark .ai-model-menu, body.realdark .ai-model-menu { --am-surface: #242424; --am-text: #ececec; --am-muted: #adb1b8; --am-border: #3a3a3a; --am-hover: #333; }
</style>
