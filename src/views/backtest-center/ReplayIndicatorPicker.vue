<template>
  <div class="replay-indicators">
    <a-popover v-model="open" trigger="click" placement="bottomLeft" :overlay-class-name="isDark ? 'replay-indicators-popup replay-indicators-popup--dark' : 'replay-indicators-popup'" @visibleChange="onOpen">
      <a-button size="small" class="replay-indicators__trigger" :class="{ 'replay-indicators__trigger--open': open }" :aria-expanded="open" aria-haspopup="dialog">
        <a-icon v-if="loading || running" type="loading" />
        <a-icon v-else type="code" /><span>{{ $t('backtestReplay.customIndicators') }}</span>
        <span v-if="selected.length" class="replay-indicators__count">{{ selected.length }}</span><a-icon type="down" />
      </a-button>
      <div slot="content" class="replay-indicators__menu">
        <a-input v-model="search" allow-clear :placeholder="$t('community.searchPlaceholder')" :aria-label="$t('community.searchPlaceholder')">
          <a-icon slot="prefix" type="search" />
        </a-input>
        <div v-if="failed" class="replay-indicators__feedback">
          {{ $t('community.loadFailed') }}
          <a-button size="small" @click="loadIndicators">{{ $t('dashboard.indicator.retry') }}</a-button>
        </div>
        <a-spin :spinning="loading">
          <div class="replay-indicators__list">
            <div v-for="item in filtered" :key="item.id" class="replay-indicators__item" :class="{ 'replay-indicators__item--selected': isSelected(item.id) }">
              <a-checkbox :checked="isSelected(item.id)" :disabled="!hasCode(item)" @change="toggle(item, $event.target.checked)">
                <span :title="item.name">{{ item.name }}</span>
              </a-checkbox>
              <button
                v-if="isSelected(item.id)"
                type="button"
                class="replay-indicators__settings"
                :title="$t('indicatorIde.paramPanel.button')"
                :aria-label="$t('indicatorIde.paramPanel.button')"
                @click="editParams(item.id)">
                <a-icon type="setting" />
              </button>
            </div>
            <a-empty v-if="!loading && !failed && !filtered.length" :description="$t(search ? 'aiAssetAnalysis.search.noResults' : 'indicatorIde.noIndicatorsYet')" />
          </div>
        </a-spin>
      </div>
    </a-popover>
    <div v-if="selected.length" class="replay-indicators__selected">
      <chart-indicator-chip
        v-for="item in selected"
        :key="item.id"
        :label="item.name"
        :is-dark="isDark"
        @settings="editParams(item.originalId)"
        @remove="$emit('change', { action: 'remove', indicator: item })" />
    </div>
    <a-modal
      :visible="!!editing"
      :title="editing ? editing.name : ''"
      :width="460"
      :ok-text="$t('indicatorIde.paramPanel.apply')"
      :cancel-text="$t('common.cancel')"
      @ok="applyParams"
      @cancel="editing = null">
      <a-empty v-if="!specs.length" :description="$t('indicatorIde.paramPanel.noParams')" />
      <a-form layout="vertical" class="replay-indicators__params">
        <a-form-item v-for="spec in specs" :key="spec.name" :label="spec.label || spec.name" :help="spec.rangeText">
          <a-switch v-if="spec.type === 'bool'" :checked="!!draft[spec.name]" @change="value => $set(draft, spec.name, value)" />
          <a-select v-else-if="spec.values && spec.values.length" v-model="draft[spec.name]">
            <a-select-option v-for="option in spec.values" :key="String(option)" :value="option">{{ option }}</a-select-option>
          </a-select>
          <a-input-number
            v-else-if="spec.type === 'int' || spec.type === 'float'"
            v-model="draft[spec.name]"
            :min="spec.min"
            :max="spec.max"
            :step="spec.step || (spec.type === 'int' ? 1 : 0.1)"
            :precision="spec.type === 'int' ? 0 : undefined" />
          <a-input v-else v-model="draft[spec.name]" />
        </a-form-item>
      </a-form>
      <a-button v-if="specs.length" @click="draft = normalizeParams(editing.code)">{{ $t('indicatorIde.paramPanel.reset') }}</a-button>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'
import ChartIndicatorChip from '@/views/indicator-analysis/components/ChartIndicatorChip.vue'
import { createReplayIndicator, replayIndicatorCode, replayIndicatorParams } from '@/utils/replayIndicators.mjs'
import { parseIndicatorParamSpecs } from '@/utils/indicatorParams.mjs'

export default {
  name: 'ReplayIndicatorPicker',
  components: { ChartIndicatorChip },
  props: {
    indicators: { type: Array, default: () => [] },
    running: { type: Boolean, default: false },
    isDark: { type: Boolean, default: false }
  },
  data () {
    return { open: false, loading: false, failed: false, loaded: false, items: [], search: '', editing: null, draft: {} }
  },
  computed: {
    selected () { return this.indicators.filter(item => item.type === 'python') },
    filtered () {
      const query = this.search.trim().toLowerCase()
      return this.items.filter(item => String(item.name || '').toLowerCase().includes(query))
    },
    specs () { return parseIndicatorParamSpecs(this.editing?.code, this.$t('indicatorIde.paramPanel.range')) }
  },
  methods: {
    normalizeParams: replayIndicatorParams,
    hasCode (item) { return !!replayIndicatorCode(item).trim() },
    isSelected (id) { return this.selected.some(item => String(item.originalId) === String(id)) },
    onOpen (visible) { if (visible && !this.loaded && !this.loading) return this.loadIndicators() },
    async loadIndicators () {
      if (this.loading) return
      this.loading = true
      this.failed = false
      try {
        const response = await request({ url: '/api/indicator/getIndicators', method: 'get' })
        if (response?.code !== 1 || !Array.isArray(response.data)) throw new Error('Invalid indicator response')
        if (this._isDestroyed) return
        this.items = response.data
        this.loaded = true
      } catch (_) {
        if (!this._isDestroyed) this.failed = true
      } finally {
        if (!this._isDestroyed) this.loading = false
      }
    },
    toggle (item, checked) {
      const indicator = checked ? createReplayIndicator(item) : this.selected.find(selected => String(selected.originalId) === String(item.id))
      if (indicator) this.$emit('change', { action: checked ? 'add' : 'remove', indicator })
    },
    editParams (id) {
      const indicator = this.selected.find(item => String(item.originalId) === String(id))
      if (!indicator) return
      this.editing = indicator
      this.draft = replayIndicatorParams(indicator.code, indicator.params)
      this.open = false
    },
    applyParams () {
      if (!this.editing) return
      this.$emit('change', { action: 'update', indicator: { ...this.editing, params: replayIndicatorParams(this.editing.code, this.draft) } })
      this.editing = null
    }
  }
}
</script>

<style lang="less" scoped>
.replay-indicators {
  display: contents;

  &__trigger.ant-btn {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 6px;
    height: 30px;
    min-height: 30px;
    padding: 0 10px;
    border-color: var(--qd-border-strong);
    border-radius: 6px;
    background: var(--qd-surface-subtle);
    box-shadow: none;
    color: var(--qd-text-secondary);
    font-size: 12px;
    font-weight: 500;

    &:hover,
    &:focus-visible,
    &.replay-indicators__trigger--open { border-color: var(--primary-color, #1890ff); color: var(--primary-color, #1890ff); }

    > span { margin-left: 0; }
  }
  &__count { min-width: 18px; padding: 0 4px; border-radius: 4px; background: var(--qd-border); color: var(--qd-text-secondary); font-size: 11px; line-height: 18px; text-align: center; }
  &__menu { width: min(360px, calc(100vw - 48px)); }
  &__list { max-height: ~"min(320px, 50vh)"; overflow-y: auto; margin-top: 8px; scrollbar-width: thin; }
  &__item { display: flex; align-items: center; gap: 8px; min-height: 40px; margin: 2px 0; padding: 4px 6px; border-radius: 6px; }
  &__item .ant-checkbox-wrapper { display: flex; flex: 1 1 auto; align-items: center; min-width: 0; margin: 0; font-size: 13px; line-height: 24px; }
  &__settings { display: inline-flex; flex: 0 0 28px; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: inherit; font-size: 14px; cursor: pointer; }
  &__feedback { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 12px; }
  &__selected { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; max-width: 100%; }
  &__params .ant-input-number { width: 100%; }
}
</style>

<style lang="less">
.replay-indicators-popup {
  --picker-surface: #fff;
  --picker-raised: #f7f9fc;
  --picker-hover: #edf0f5;
  --picker-border: #e2e8f0;
  --picker-text: #434651;
  --picker-muted: #7b8492;

  &--dark {
    --picker-surface: #1d1f22;
    --picker-raised: #171717;
    --picker-hover: #30343b;
    --picker-border: #3a3f48;
    --picker-text: #d1d4dc;
    --picker-muted: #929aa7;
  }

  .ant-popover-inner { border: 1px solid var(--picker-border); border-radius: 8px; background: var(--picker-surface); }
  .ant-popover-inner-content { padding: 12px; color: var(--picker-text); }
  .ant-popover-arrow { border-color: var(--picker-surface) !important; }
  .ant-checkbox-wrapper { color: var(--picker-text); }
  .ant-checkbox { top: 0; flex: 0 0 auto; }
  .ant-checkbox + span { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ant-checkbox-disabled + span { color: var(--picker-muted); }
  .ant-checkbox-inner { background: var(--picker-surface); border-color: var(--picker-border); }
  .ant-checkbox-checked .ant-checkbox-inner { background: var(--primary-color, #1890ff); border-color: var(--primary-color, #1890ff); }
  .ant-input { height: 32px; border-color: var(--picker-border); border-radius: 6px; background: var(--picker-raised); color: var(--picker-text); font-size: 12px; }
  .ant-input::placeholder,
  .ant-input-prefix,
  .ant-input-clear-icon { color: var(--picker-muted); }
  .replay-indicators__item:hover,
  .replay-indicators__item--selected { background: var(--picker-raised); }
  .replay-indicators__settings { color: var(--picker-muted); }
  .replay-indicators__settings:hover { background: var(--picker-hover); color: var(--picker-text); }
  .replay-indicators__settings:focus-visible { outline: 2px solid var(--primary-color, #1890ff); outline-offset: 1px; }
  .replay-indicators__feedback .ant-btn { border-color: var(--picker-border); background: var(--picker-raised); color: var(--picker-text); }
}
</style>
