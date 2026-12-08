<template>
  <span class="asset-logo" :class="{ 'has-logo': loaded }" aria-hidden="true">
    <span v-if="!loaded" class="asset-logo__monogram" :class="{ 'is-long': monogram.length > 3 }">{{ monogram }}</span>
    <img
      v-if="source"
      :key="source"
      :src="source"
      :class="{ 'is-loaded': loaded }"
      alt=""
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      draggable="false"
      @load="handleLoad"
      @error="nextSource">
  </span>
</template>

<script>
import { assetLogoSources, assetMonogram } from '@/utils/assetLogo'

export default {
  name: 'AssetLogo',
  props: { asset: { type: Object, required: true } },
  data: () => ({ sourceIndex: 0, loaded: false }),
  computed: {
    sourceKey () { return assetLogoSources(this.asset).join('\n') },
    source () { return this.sourceKey.split('\n')[this.sourceIndex] || '' },
    monogram () { return assetMonogram(this.asset) }
  },
  watch: {
    sourceKey () { this.sourceIndex = 0; this.loaded = false }
  },
  methods: {
    handleLoad (event) {
      if (event.target.getAttribute('src') === this.source) this.loaded = true
    },
    nextSource (event) {
      if (event.target.getAttribute('src') !== this.source) return
      this.loaded = false
      this.sourceIndex++
    }
  }
}
</script>

<style lang="less" scoped>
.asset-logo {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  overflow: hidden;
  border-radius: 8px;
  color: var(--qd-text-muted, #8c8c8c);
  background: var(--qd-panel, #fff);
  box-shadow: inset 0 0 0 1px var(--qd-border-soft, #e8e8e8);

  &.has-logo { background: #fff; box-shadow: none; }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 4px;
    box-sizing: border-box;
    object-fit: contain;
    opacity: 0;
    &.is-loaded { opacity: 1; }
  }
}
.asset-logo__monogram {
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  &.is-long { font-size: 9px; }
}
</style>
