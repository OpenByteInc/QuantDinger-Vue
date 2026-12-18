<template>
  <span class="asset-logo" :class="{ 'has-logo': !!source }" aria-hidden="true">
    <span v-if="!source" class="asset-logo__monogram" :class="{ 'is-long': monogram.length > 3 }">{{ monogram }}</span>
    <img
      v-if="source"
      :src="source"
      class="is-loaded"
      alt=""
      draggable="false"
      @error="source = ''">
  </span>
</template>

<script>
import { assetLogoSources, assetMonogram } from '@/utils/assetLogo'
import { observeLogo } from '@/utils/assetLogoCache.mjs'

export default {
  name: 'AssetLogo',
  props: { asset: { type: Object, required: true } },
  data: () => ({ source: '' }),
  computed: {
    sourceKey () { return assetLogoSources(this.asset).join('\n') },
    monogram () { return assetMonogram(this.asset) }
  },
  watch: { sourceKey: 'refreshLogo' },
  mounted () { this.refreshLogo() },
  beforeDestroy () { this._stopLogo?.() },
  methods: {
    refreshLogo () {
      this._stopLogo?.()
      this.source = ''
      if (this.sourceKey) this._stopLogo = observeLogo(this.$el, this.sourceKey.split('\n'), data => { this.source = data })
    }
  }
}
</script>

<style lang="less" scoped>
.asset-logo {
  --asset-logo-size: 36px;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--asset-logo-size);
  height: var(--asset-logo-size);
  overflow: hidden;
  border-radius: var(--qd-radius-sm);
  color: var(--qd-text-secondary);
  background: var(--qd-surface-subtle);
  font-size: calc(var(--asset-logo-size) * 0.32);

  &.has-logo { background: #fff; }
  &:not(.has-logo) { box-shadow: inset 0 0 0 1px var(--qd-border); }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    padding: 2px;
    object-fit: contain;
    opacity: 0;
    &.is-loaded { opacity: 1; }
  }
}
.asset-logo__monogram {
  font-weight: 600;
  line-height: 1;
  &.is-long { font-size: 0.8em; letter-spacing: -0.03em; }
}
</style>
