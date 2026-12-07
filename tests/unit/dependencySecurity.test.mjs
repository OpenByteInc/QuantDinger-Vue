import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { guardLocaleMutations, normalizeLocale } from '../../src/locales/localeSecurity.mjs'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const VueI18n = require('vue-i18n')
Vue.use(VueI18n)

test('locale values from storage or URLs cannot select inherited keys', () => {
  for (const value of ['__proto__', 'constructor', 'toString', 'prototype', {}, null, ['zh-CN']]) {
    assert.equal(normalizeLocale(value, ['en-US', 'zh-CN'], 'en-US'), 'en-US')
  }
  assert.equal(normalizeLocale('zh-CN', ['en-US', 'zh-CN'], 'en-US'), 'zh-CN')
})

test('all Vue I18n message and format mutation APIs reject prototype locales', () => {
  const i18n = guardLocaleMutations(new VueI18n({ locale: 'en-US', messages: {} }), ['en-US', 'zh-CN'])
  const keys = Object.keys
  for (const method of ['setLocaleMessage', 'mergeLocaleMessage', 'setDateTimeFormat', 'mergeDateTimeFormat', 'setNumberFormat', 'mergeNumberFormat']) {
    for (const locale of ['__proto__', 'constructor', 'toString', 'not-supported']) {
      assert.throws(() => i18n[method](locale, { qdPolluted: true, keys: 'changed' }), RangeError)
    }
  }
  assert.equal(Object.prototype.qdPolluted, undefined)
  assert.equal(Object.keys, keys)
  i18n.setLocaleMessage('en-US', { hello: 'Hello' })
  i18n.mergeLocaleMessage('en-US', { bye: 'Goodbye' })
  assert.equal(i18n.t('hello'), 'Hello')
  assert.equal(i18n.t('bye'), 'Goodbye')
  i18n.setNumberFormat('en-US', { money: { style: 'currency', currency: 'USD' } })
  assert.equal(i18n.n(12, 'money'), '$12.00')
})

test('production Vue uses runtime-only rendering, not untrusted template compilation', () => {
  assert.equal(Vue.compile, undefined)
  const pkg = require('vue/package.json')
  assert.match(pkg.module, /vue\.runtime\./)
  const source = fs.readFileSync(new URL('../../src/locales/index.js', import.meta.url), 'utf8')
  assert.ok(source.indexOf('lang = normalizeLocale(') < source.indexOf("storage.set('lang', lang)"))
})

test('both Mock forks reject prototype pollution in their installed entrypoints', () => {
  const pluginRequire = createRequire(require.resolve('vite-plugin-mock'))
  for (const Mock of [pluginRequire('mockjs'), require('mockjs2')]) {
    for (const payload of [
      JSON.parse('{"__proto__":{"qdPolluted":true}}'),
      JSON.parse('{"constructor":{"prototype":{"qdPolluted":true}}}'),
      { nested: JSON.parse('{"__proto__":{"qdPolluted":true}}') },
      Object.create({ qdPolluted: true })
    ]) {
      const result = Mock.Util.extend({}, payload)
      assert.equal(Object.prototype.qdPolluted, undefined)
      assert.equal(result.qdPolluted, undefined)
      assert.equal(Object.hasOwn(result, 'constructor'), false)
    }
    assert.deepEqual(Mock.Util.extend({}, { nested: { value: 42 }, items: [1, 2] }), { nested: { value: 42 }, items: [1, 2] })
  }
})

test('Docker installs the committed security patches before dependencies', () => {
  const docker = fs.readFileSync(new URL('../../Dockerfile', import.meta.url), 'utf8')
  assert.ok(docker.indexOf('COPY patches ./patches') < docker.indexOf('RUN pnpm install'))
  assert.match(docker, /NGINX_IMAGE=nginx:1\.30\.8-alpine3\.24-slim/)
  assert.match(docker, /ARG OS_PATCH_LEVEL=/)
  assert.match(docker, /apk upgrade --no-cache/)
})

test('unwrapped Vue I18n rejects inherited locale keys and nested pollution', () => {
  const i18n = new VueI18n({ locale: 'en-US', messages: {} })
  const keys = Object.keys
  for (const method of ['setLocaleMessage', 'mergeLocaleMessage', 'setDateTimeFormat', 'mergeDateTimeFormat', 'setNumberFormat', 'mergeNumberFormat']) {
    for (const locale of ['__proto__', 'constructor', 'toString', 'prototype', null, {}]) {
      assert.throws(() => i18n[method](locale, { qdPolluted: true, keys: 'changed' }), RangeError)
    }
  }
  i18n.mergeLocaleMessage('en-US', JSON.parse('{"nested":{"__proto__":{"qdPolluted":true}},"safe":"OK"}'))
  assert.equal(i18n.t('safe'), 'OK')
  assert.equal(Object.prototype.qdPolluted, undefined)
  assert.equal(Object.keys, keys)
})

test('Vue compiler entrypoints ignore inherited static class and style code', () => {
  for (const entry of ['vue-template-compiler', 'vue-template-compiler/browser.js', 'vue/compiler-sfc']) {
    const compiler = require(entry)
    Object.prototype.staticClass = 'globalThis.qdCompilerPolluted = true'
    Object.prototype.staticStyle = 'globalThis.qdCompilerPolluted = true'
    try {
      const result = compiler.compile
        ? compiler.compile('<div><span>safe</span></div>')
        : compiler.compileTemplate({ source: '<div><span>safe</span></div>', filename: 'safe.vue' })
      assert.doesNotMatch(JSON.stringify(result.render || result.code), /qdCompilerPolluted/, entry)
    } finally {
      delete Object.prototype.staticClass
      delete Object.prototype.staticStyle
    }
    const valid = compiler.compile
      ? compiler.compile('<div class="safe" style="color:red">safe</div>')
      : compiler.compileTemplate({ source: '<div class="safe" style="color:red">safe</div>', filename: 'safe.vue' })
    assert.match(valid.render || valid.code, /staticClass/)
    assert.match(valid.render || valid.code, /staticStyle/)
  }
})

test('Vue raw-text parsing handles malformed million-character input within a bounded process', () => {
  for (const entry of ['vue-template-compiler', 'vue-template-compiler/browser.js', 'vue/compiler-sfc']) {
    const child = spawnSync(process.execPath, ['-e', `
      const compiler = require(${JSON.stringify(require.resolve(entry))});
      const source = '<div><script>' + '<'.repeat(1000000) + '</textarea></div>';
      if (compiler.compile) compiler.compile(source);
      else compiler.compileTemplate({ source, filename: 'untrusted.vue' });
    `], { timeout: 5000, encoding: 'utf8' })
    assert.equal(child.error, undefined, `${entry}: ${child.error}`)
    assert.equal(child.status, 0, child.stderr)
  }
})

test('legacy Glob fails closed on absolute exclusions under magical roots, preserving normal callback and sync APIs', async () => {
  const glob = createRequire(require.resolve('eslint'))('glob')
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'qd-glob-security-'))
  try {
    fs.writeFileSync(path.join(directory, 'keep.txt'), 'safe')
    fs.writeFileSync(path.join(directory, 'skip.txt'), 'private')
    assert.deepEqual(glob.sync('*.txt', { cwd: directory, ignore: 'skip.txt' }), ['keep.txt'])
    const result = await new Promise((resolve, reject) => glob('*.txt', { cwd: directory, ignore: 'skip.txt' }, (error, files) => error ? reject(error) : resolve(files)))
    assert.deepEqual(result, ['keep.txt'])
    for (const field of ['root', 'cwd']) {
      const options = { cwd: directory, [field]: path.join(directory, '{7,8}'), ignore: '/skip.txt' }
      assert.throws(() => glob.sync('*.txt', options), /Absolute ignore patterns/)
      assert.throws(() => glob('*.txt', options, () => {}), /Absolute ignore patterns/)
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
