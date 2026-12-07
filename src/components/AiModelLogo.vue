<template>
  <span class="ai-model-logo" aria-hidden="true">
    <img
      v-if="src && !failed"
      :src="src"
      :class="{ 'is-monochrome': monochrome }"
      alt=""
      draggable="false"
      @error="failed = true">
    <a-icon v-else type="robot" />
  </span>
</template>

<script>
import { modelBrand } from '@/utils/modelBrand'
import openai from '@/assets/model-logos/openai.svg?url'
import claude from '@/assets/model-logos/claude-color.svg?url'
import gemini from '@/assets/model-logos/gemini-color.svg?url'
import deepseek from '@/assets/model-logos/deepseek-color.svg?url'
import qwen from '@/assets/model-logos/qwen-color.svg?url'
import grok from '@/assets/model-logos/grok.svg?url'
import meta from '@/assets/model-logos/meta-color.svg?url'
import mistral from '@/assets/model-logos/mistral-color.svg?url'
import kimi from '@/assets/model-logos/kimi-color.svg?url'
import zai from '@/assets/model-logos/zai.svg?url'

const logos = { openai, claude, gemini, deepseek, qwen, grok, meta, mistral, kimi, zai }

export default {
  name: 'AiModelLogo',
  props: { model: { type: String, default: '' } },
  data: () => ({ failed: false }),
  computed: {
    brand () { return modelBrand(this.model) },
    src () { return logos[this.brand] },
    monochrome () { return ['openai', 'grok', 'zai'].includes(this.brand) }
  },
  watch: { model () { this.failed = false } }
}
</script>

<style lang="less">
.ai-model-logo {
  display: inline-flex; align-items: center; justify-content: center;
  flex: 0 0 18px; width: 18px; height: 18px; color: inherit; font-size: 18px; line-height: 1;
  img { display: block; width: 100%; height: 100%; object-fit: contain; }
}
body.dark .ai-model-logo img.is-monochrome,
body.realdark .ai-model-logo img.is-monochrome { filter: invert(1); }
</style>
