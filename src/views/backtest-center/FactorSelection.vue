<template>
  <section class="factor-selection config-section" :class="{ 'factor-selection--dark': isDark }">
    <div class="factor-selection__heading">
      <div class="factor-selection__title"><span class="step-badge">1</span><h2>{{ $t('factorLab.selectFactors') }}</h2></div>
      <a-button class="factor-selection__library" type="link" size="small" icon="appstore" @click="libraryVisible = true">{{ $t('factorLab.library') }}</a-button>
    </div>
    <a-select
      :value="ids"
      mode="multiple"
      show-search
      option-filter-prop="children"
      class="full-width"
      :max-tag-count="2"
      :placeholder="$t('factorLab.selectFactors')"
      :aria-label="$t('factorLab.selectFactors')"
      :loading="loading"
      @change="select">
      <a-select-option v-for="item in factors" :key="item.factor_id" :value="item.factor_id">{{ name(item) }} · {{ item.factor_id }}</a-select-option>
    </a-select>
    <p class="factor-selection__hint">{{ $t(value.length > 1 ? 'factorLab.selectionMultiple' : 'factorLab.selectionSingle', { count: value.length }) }}</p>
    <div class="factor-selection__list">
      <details v-for="item in selected" :key="item.factor_id" class="factor-selection__item">
        <summary><span>{{ name(item) }}</span><a-icon type="down" /><small class="factor-selection__summary">{{ parameterSummary(item) }} · {{ $t(spec(item).direction === -1 ? 'factorLab.lower' : 'factorLab.higher') }}</small></summary>
        <div class="factor-selection__fields">
          <label>{{ $t('factorLab.direction') }}
            <a-select :value="spec(item).direction" @change="update(item, { direction: $event })">
              <a-select-option :value="1">{{ $t('factorLab.higher') }}</a-select-option>
              <a-select-option :value="-1">{{ $t('factorLab.lower') }}</a-select-option>
            </a-select>
          </label>
          <label v-for="(parameterValue, key) in spec(item).factorParams" :key="key">{{ parameterName(key) }}
            <a-switch v-if="typeof parameterValue === 'boolean'" :checked="parameterValue" @change="parameter(item, key, $event)" />
            <a-select v-else-if="schema(item, key).type === 'enum'" :value="parameterValue" @change="parameter(item, key, $event)">
              <a-select-option v-for="option in schema(item, key).options" :key="option" :value="option">{{ option }}</a-select-option>
            </a-select>
            <a-input-number
              v-else-if="typeof parameterValue === 'number'"
              :value="parameterValue"
              :min="schema(item, key).minimum"
              :max="schema(item, key).maximum"
              :step="schema(item, key).step || 1"
              @change="parameter(item, key, $event)" />
            <a-input v-else :value="parameterValue" @change="parameter(item, key, $event.target.value)" />
          </label>
        </div>
      </details>
    </div>
    <div v-if="value.length > 1" class="factor-selection__combine"><a-checkbox :checked="combine" @change="$emit('combine', $event.target.checked)">{{ $t('factorLab.combine') }}</a-checkbox><evolution-info :label="$t('factorLab.combine')" :text="$t('factorLab.combineHint')" /></div>
    <div v-if="value.length > 1 && combine" class="factor-selection__weights">
      <div class="factor-selection__weights-heading"><span>{{ $t('factorLab.weight') }}</span><span>{{ $t('factorLab.normalizedShare') }}</span></div>
      <div v-for="item in selected" :key="item.factor_id" class="factor-selection__weight-row">
        <label :for="`factor-weight-${item.factor_id}`">{{ name(item) }}</label>
        <a-input-number
          :id="`factor-weight-${item.factor_id}`"
          :aria-label="`${name(item)} · ${$t('factorLab.weight')}`"
          :value="spec(item).weight"
          :min="0.01"
          :max="100"
          :step="0.1"
          @change="update(item, { weight: $event })" />
        <strong>{{ weightShare(item) }}%</strong>
      </div>
    </div>
    <factor-library-modal
      :visible="libraryVisible"
      :is-dark="isDark"
      asset-type="portfolio_strategy"
      selection-mode
      @select="fromLibrary"
      @close="closeLibrary" />
  </section>
</template>

<script>
import FactorLibraryModal from '@/views/strategy-ide/FactorLibraryModal.vue'
import EvolutionInfo from './EvolutionInfo.vue'
export default {
  name: 'FactorSelection',
  components: { FactorLibraryModal, EvolutionInfo },
  props: { factors: { type: Array, default: () => [] }, value: { type: Array, default: () => [] }, combine: Boolean, loading: Boolean, isDark: Boolean },
  data: () => ({ libraryVisible: false }),
  computed: {
    ids () { return this.value.map(item => item.factorId) },
    selected () { return this.value.map(item => this.factors.find(factor => factor.factor_id === item.factorId) || { factor_id: item.factorId }) }
  },
  methods: {
    name (item) { return item.name_i18n_key && this.$te(item.name_i18n_key) ? this.$t(item.name_i18n_key) : item.display_name || item.factor_id },
    schema (item, key) { return (item.parameter_schema || {})[key] || {} },
    parameterName (key) { if (key === 'period') return this.$t('factorLab.parameterPeriod'); const translated = `factorLibrary.params.${key}`; return this.$te(translated) ? this.$t(translated) : key.replace(/_/g, ' ') },
    spec (item) { return this.value.find(value => value.factorId === item.factor_id) || { direction: 1, weight: 1, factorParams: {} } },
    parameterSummary (item) { return Object.entries(this.spec(item).factorParams).map(([key, value]) => `${this.parameterName(key)} ${value}`).join(' · ') || item.factor_id },
    weightShare (item) { const total = this.value.reduce((sum, spec) => sum + Number(spec.weight || 0), 0); return total > 0 ? (Number(this.spec(item).weight || 0) / total * 100).toFixed(1) : '0.0' },
    select (value) {
      const ids = Array.isArray(value) ? value : [value]
      this.$emit('input', ids.filter(Boolean).map(factorId => {
        const factor = this.factors.find(item => item.factor_id === factorId) || {}
        return this.value.find(item => item.factorId === factorId) || { factorId, factorParams: { ...(factor.default_params || {}) }, direction: factor.direction_hint === 'lower_is_bullish' ? -1 : 1, weight: 1 }
      }))
    },
    update (item, changes) {
      if (Object.values(changes).some(value => value === null || value === undefined)) return
      this.$emit('input', this.value.map(value => value.factorId === item.factor_id ? { ...value, ...changes } : value))
    },
    parameter (item, key, value) { if (value !== null && value !== undefined) this.update(item, { factorParams: { ...this.spec(item).factorParams, [key]: value } }) },
    async fromLibrary (factor) {
      this.$emit('catalog-factor', factor)
      const next = { factorId: factor.factor_id, factorParams: { ...(factor.default_params || {}) }, direction: factor.direction_hint === 'lower_is_bullish' ? -1 : 1, weight: 1 }
      if (!this.value.some(item => item.factorId === factor.factor_id)) this.$emit('input', [...this.value, next])
      this.libraryVisible = false
    },
    closeLibrary () { this.libraryVisible = false; this.$emit('reload') }
  }
}
</script>

<style lang="less" scoped>
.factor-selection {
  h2 { margin: 0; font-size: 14px; font-weight: 600; color: var(--backtest-heading, inherit); }
  &__heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
  &__title { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .step-badge { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border: 1px solid color-mix(in srgb, var(--primary-color) 28%, var(--backtest-border)); border-radius: 50%; background: color-mix(in srgb, var(--primary-color) 10%, var(--backtest-surface)); color: color-mix(in srgb, var(--primary-color) 40%, var(--backtest-heading)); font-size: 12px; }
  &__library { flex: none; margin-inline-start: auto; padding: 0 8px; border: 0; border-radius: var(--qd-radius-sm); font-size: 12px; }
  &__library:hover { background: var(--qd-surface-hover); }
  &__hint { margin: 8px 0 0; color: var(--text-secondary, #8b95a5); font-size: 12px; line-height: 1.6; }
  &__list { margin-top: 12px; display: grid; gap: 8px; }
  &__item { border: 1px solid var(--backtest-border, #e4e9f0); border-radius: 8px; padding: 10px 12px; }
  summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; cursor: pointer; list-style: none; font-size: 13px; }
  summary span { flex: 1; min-width: 0; overflow-wrap: anywhere; font-weight: 600; }
  summary small { color: var(--text-secondary, #8b95a5); font-size: 10px; }
  summary .factor-selection__summary { flex-basis: 100%; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere; }
  &__item[open] summary > .anticon { transform: rotate(180deg); }
  &__weights { margin-top: 12px; border: 1px solid var(--backtest-border); border-radius: 8px; padding: 12px; }
  &__weights-heading { display: flex; justify-content: space-between; margin-bottom: 8px; color: var(--backtest-muted); font-size: 11px; }
  &__weight-row { display: grid; grid-template-columns: minmax(0, 1fr) 72px 54px; gap: 8px; align-items: center; padding: 6px 0; label { overflow-wrap: anywhere; } strong { text-align: end; color: var(--primary-color); font-size: 12px; font-variant-numeric: tabular-nums; } }
  &__fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding-top: 14px; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; }
  .ant-select, .ant-input-number { width: 100%; }
  &__combine { display: flex; align-items: center; gap: 6px; margin: 14px 0 0; font-size: 13px; }
  &__combine /deep/ .ant-checkbox-wrapper { display: inline-flex; flex-direction: row; align-items: center; font-size: inherit; color: var(--workspace-text, inherit); }
}
.factor-selection--dark /deep/ .ant-select-selection__choice { background: #25282d; border-color: #3b4048; color: #e1e7ef; }
.factor-selection--dark /deep/ .ant-select-selection__choice__remove { color: #a3abb6; }
</style>
