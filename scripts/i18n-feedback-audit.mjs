import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { parse } = createRequire(require.resolve('eslint'))('espree')
const { parseComponent } = require('vue-template-compiler')
const translationHelpers = new Set(['$t', 't', 'tr', 'i18nRender', 'i18nText', 'tOr', 'tx', 'formatMessage'])
const feedbackProperties = new Set(['message', 'description', 'title', 'content', 'okText', 'cancelText'])

function name (node) {
  if (node?.type === 'Identifier') return node.name
  if (node?.type === 'Literal') return node.value
  if (node?.type === 'MemberExpression') return name(node.property)
  return ''
}

function children (node) {
  return Object.entries(node).filter(([key]) => key !== 'loc').flatMap(([, value]) =>
    Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : [])
}

function translated (node) {
  if (!node || typeof node !== 'object') return false
  if (node.type === 'CallExpression' && translationHelpers.has(name(node.callee))) return true
  return children(node).some(translated)
}

function textLeaves (node) {
  if (!node) return []
  if (node.type === 'Literal' && typeof node.value === 'string') return [{ text: node.value, node }]
  if (node.type === 'ConditionalExpression') return [...textLeaves(node.consequent), ...textLeaves(node.alternate)]
  if (node.type === 'LogicalExpression') {
    return [...textLeaves(node.left), ...(translated(node.left) ? [] : textLeaves(node.right))]
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') return [...textLeaves(node.left), ...textLeaves(node.right)]
  if (node.type === 'TemplateLiteral') return node.quasis.map(part => ({ text: part.value.cooked || '', node: part }))
  if (node.type === 'ObjectExpression') {
    return node.properties.filter(property => feedbackProperties.has(name(property.key))).flatMap(property => textLeaves(property.value))
  }
  return []
}

export function auditFeedbackSource (source, { vue = false } = {}) {
  let offset = 0
  if (vue) {
    const script = parseComponent(source).script
    if (!script) return []
    offset = source.slice(0, script.start).split('\n').length - 1
    source = script.content
  }
  const ast = parse(source, { ecmaVersion: 2021, sourceType: 'module', loc: true, ecmaFeatures: { jsx: true } })
  const findings = []
  function check (node, field = '') {
    for (const { text, node: leaf } of textLeaves(node)) {
      if (/\p{L}{2}/u.test(text)) findings.push({ line: leaf.loc.start.line + offset, text, field })
    }
  }
  function walk (node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'CallExpression') {
      const callee = source.slice(node.callee.start, node.callee.end)
      if (/(?:\$?message|\$?notification|\$?Modal)\.(?:error|warning|warn|success|info|confirm|open|loading)$/.test(callee) || /\.\$(?:error|warning|success|info|confirm)$/.test(callee)) {
        check(node.arguments[0])
      }
    }
    if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' && /(?:Error|Message)$|^(?:error|errorMessage)$/.test(name(node.left))) {
      check(node.right, name(node.left))
    }
    children(node).forEach(walk)
  }
  walk(ast)
  return findings
}
