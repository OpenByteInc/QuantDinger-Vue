export function modelBrand (id) {
  const parts = String(id || '').trim().toLowerCase().split('/')
  const model = parts[parts.length - 1]
  const families = [
    ['openai', /^(?:gpt(?:-|\d)|chatgpt|o[134](?:-|$)|codex)/],
    ['claude', /^claude(?:-|$)/],
    ['gemini', /^gemini(?:-|$)/],
    ['deepseek', /^deepseek(?:-|$)/],
    ['qwen', /^(?:qwen|qwq)(?:\d|-|$)/],
    ['grok', /^grok(?:-|$)/],
    ['meta', /^llama(?:\d|-|$)/],
    ['mistral', /^(?:mistral|mixtral|magistral|codestral|devstral|ministral)(?:-|$)/],
    ['kimi', /^kimi(?:-|$)/],
    ['zai', /^glm(?:-|\d|$)/]
  ]
  const family = families.find(([, pattern]) => pattern.test(model))
  if (family) return family[0]
  const owners = { openai: 'openai', anthropic: 'claude', google: 'gemini', deepseek: 'deepseek', 'deepseek-ai': 'deepseek', qwen: 'qwen', 'x-ai': 'grok', xai: 'grok', 'meta-llama': 'meta', mistralai: 'mistral', moonshotai: 'kimi', 'z-ai': 'zai', zhipu: 'zai' }
  return parts.length > 1 ? owners[parts[0]] || '' : ''
}
