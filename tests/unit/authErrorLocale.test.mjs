import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import axios from 'axios'
import { localizeAuthErrorResponse } from '../../src/utils/authErrorLocale.mjs'
import { flattenMessages, loadRuntimeOverrides } from '../../scripts/runtime-locales.mjs'
import { loadCoreLocale, localeTargets } from '../../scripts/i18n-utils.mjs'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const VueI18n = require('vue-i18n')
Vue.use(VueI18n)
const overrides = await loadRuntimeOverrides()
const localeDir = fileURLToPath(new URL('../../src/locales/lang', import.meta.url))
const messages = Object.fromEntries(['en-US', ...Object.keys(localeTargets)].map(lang => [lang, flattenMessages({
  ...loadCoreLocale(localeDir, lang).locale,
  ...overrides(lang)
})]))
const source = readFileSync(new URL('../../src/utils/request.js', import.meta.url), 'utf8')
  .replace(/^import .+\r?$/gm, '')
  .replace(/export const /g, 'const ')
  .replace(/export default request/, 'globalThis.requestUnderTest = request')
  .replace(/export \{[^}]*\}/g, '')

function client (locale = 'zh-CN') {
  const i18n = new VueI18n({ locale, messages, silentTranslationWarn: true })
  const notifications = []
  const redirects = []
  const removed = []
  const context = {
    axios,
    i18n,
    storage: { get: key => key === 'lang' ? i18n.locale : null, remove: key => removed.push(key) },
    notification: { error: value => notifications.push(value) },
    localizeAuthErrorResponse,
    translateStrategyRuntimeError: text => text,
    ACCESS_TOKEN: 'Access-Token', USER_INFO: 'User-Info', USER_ROLES: 'User-Roles',
    window: { location: { hash: '#/user/login', assign: url => redirects.push(url) } }
  }
  vm.runInNewContext(source, context)
  const request = (msg, { status = 401, url = '/api/auth/login', code = 0, data = null } = {}) => context.requestUnderTest({
    url,
    method: 'post',
    adapter: async config => {
      const response = { status, data: { code, msg, data }, config, headers: {} }
      if (status >= 400) throw new axios.AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response)
      return response
    }
  })
  return { request, i18n, notifications, redirects, removed }
}

for (const lang of Object.keys(messages)) {
  test(`password-login 401 uses ${lang} for both the inline error and Error.message`, async () => {
    const { request, i18n, redirects, removed, notifications } = client(lang)
    await assert.rejects(request('Invalid credentials'), error => {
      assert.equal(error.response.status, 401)
      assert.equal(error.response.data.code, 0)
      assert.equal(error.response.data.msg, i18n.t('user.auth.invalidCredentials'))
      assert.equal(error.message, error.response.data.msg)
      assert.equal(error.backendMessage, error.message)
      assert.notEqual(error.message, 'Invalid credentials')
      if (lang !== 'en-US') assert.notEqual(error.message, messages['en-US']['user.auth.invalidCredentials'])
      return true
    })
    assert.deepEqual(redirects, [])
    assert.deepEqual(removed, [])
    assert.deepEqual(notifications, [])
  })
}

test('business failures with HTTP 200 and later requests use the current language', async () => {
  const { request, i18n } = client()
  assert.equal((await request('Invalid credentials', { status: 200 })).msg, '账号或密码错误')
  i18n.locale = 'ko-KR'
  assert.equal((await request('Invalid credentials', { status: 200 })).msg, '아이디 또는 비밀번호가 올바르지 않습니다')
})

test('disabled-account 403 localizes both the inline message and the notification', async () => {
  const { request, notifications, i18n } = client()
  await assert.rejects(request('Account is disabled', { status: 403 }), error => {
    assert.equal(error.response.data.msg, i18n.t('user.auth.accountDisabled'))
    return true
  })
  assert.equal(notifications[0].description, i18n.t('user.auth.accountDisabled'))
})

test('code-login and reset errors retain retry counts and expiry guidance in every locale', async () => {
  const cases = [
    ['Invalid verification code', 'user.auth.invalidCode', {}],
    ['Verification code has expired', 'user.auth.expiredCode', {}],
    ['Invalid verification code. 3 attempts remaining', 'user.auth.codeAttemptsRemaining', { count: '3' }],
    ['Too many failed attempts. Please try again in 30 minutes', 'user.auth.retryMinutes', { minutes: '30' }]
  ]
  for (const lang of Object.keys(messages)) {
    const { request, i18n } = client(lang)
    for (const url of ['/api/auth/login-code', '/api/auth/reset-password']) {
      for (const [message, key, values] of cases) {
        await assert.rejects(request(message, { url, status: 400 }), error => {
          assert.equal(error.response.data.msg, i18n.t(key, values))
          assert.notEqual(error.message, message)
          assert.ok(!error.message.includes('{'))
          return true
        })
      }
    }
  }
})

test('unknown errors, Turnstile details, non-auth responses and successful tokens are preserved', async () => {
  const { request } = client()
  for (const message of ['Turnstile token expired', 'Backend diagnostic detail']) {
    await assert.rejects(request(message, { status: 400 }), error => error.response.data.msg === message)
  }
  const outsideAuth = await request('Invalid credentials', { url: '/api/broker-accounts', status: 200 })
  assert.equal(outsideAuth.msg, 'Invalid credentials')
  const token = { token: 'test-only', mfa_required: true, challenge_id: 'challenge' }
  const success = await request('MFA verification required', { status: 200, code: 1, data: token })
  assert.equal(success.data, token)
  assert.equal(success.msg, 'MFA verification required')
})

test('absolute auth URLs and alternate message fields localize without mutating the server object', () => {
  const data = { code: 0, message: 'Invalid credentials', error: 'Invalid verification code', data: { blocked: true } }
  const localized = localizeAuthErrorResponse({ config: { url: 'https://example.test/api/auth/login?client_type=pc' }, data }, key => messages['zh-CN'][key])
  assert.equal(localized.message, '账号或密码错误')
  assert.equal(localized.error, '验证码错误')
  assert.equal(localized.data, data.data)
  assert.equal(data.message, 'Invalid credentials')
  for (const value of [null, 'Gateway error', [], undefined]) {
    assert.equal(localizeAuthErrorResponse({ config: { url: '/api/auth/login' }, data: value }, () => assert.fail()), value)
  }
})
