const number = '[+−-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?'
const currency = '(?:USDT|USDC|USD|HKD|CNY|RMB|EUR|GBP|BTC|ETH|美元|美金|港元|港币|人民币|元|积分)'
const standaloneNumber = '[+−-]?(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+\\.\\d+)'
const valuePattern = new RegExp(`(?<![\\w.:/&#-])(?:[a-zA-Z_][\\w]*(?:\\\\_\\w+)*\\s*=\\s*${number}|[$¥€£]\\s*${number}|${number}\\s*(?:[%％]|${currency}(?![a-zA-Z]))|${standaloneNumber})(?![\\w./:%％])`, 'g')
const protectedPattern = /(?:https?:\/\/[^\s<>]+|&(?:#\d+|#x[\da-f]+|\w+);|(?:\bv(?:ersion)?\s*|版本\s*)\d+(?:\.\d+)*|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}:\d{2}(?::\d{2})?|(?:trade|log|check):[\w.-]+)/gi

function highlightText (text) {
  let cursor = 0
  const result = []
  for (const match of text.matchAll(protectedPattern)) {
    result.push(text.slice(cursor, match.index).replace(valuePattern, '<span class="review-key-value">$&</span>'), match[0])
    cursor = match.index + match[0].length
  }
  result.push(text.slice(cursor).replace(valuePattern, '<span class="review-key-value">$&</span>'))
  return result.join('')
}

// Input must already be escaped text or HTML produced by renderSafeMarkdown.
export function highlightReviewValues (html) {
  let protectedDepth = 0
  return String(html || '').split(/(<[^>]*>)/g).map(part => {
    if (part.startsWith('<')) {
      if (/^<(?:a|code|pre)\b/i.test(part)) protectedDepth++
      if (/^<\/(?:a|code|pre)\s*>/i.test(part)) protectedDepth = Math.max(0, protectedDepth - 1)
      return part
    }
    return protectedDepth ? part : highlightText(part)
  }).join('')
}
