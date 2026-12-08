const messageKeys = new Map([
  ['Invalid credentials', 'user.auth.invalidCredentials'],
  ['Missing username/email or password', 'user.auth.missingCredentials'],
  ['Account is disabled', 'user.auth.accountDisabled'],
  ['Account is pending activation', 'user.auth.accountPending'],
  ['This account was created with email verification code and has no password set. Please use email code login or set a password first in your profile settings.', 'user.auth.noPassword'],
  ['Invalid verification code', 'user.auth.invalidCode'],
  ['Verification code has expired', 'user.auth.expiredCode'],
  ['Verification code is required', 'user.login.codeRequired'],
  ['Invalid email address', 'user.login.emailInvalid'],
  ['Login failed', 'user.login.failed'],
  ['Failed to send verification code', 'user.sendCodeFailed']
])

function translateMessage (message, translate) {
  if (typeof message !== 'string') return message
  const key = messageKeys.get(message.trim())
  if (key) return translate(key, message)
  const remaining = message.match(/^Invalid verification code\. (\d+) attempts remaining$/)
  if (remaining) return translate('user.auth.codeAttemptsRemaining', message, { count: remaining[1] })
  const locked = message.match(/^Too many failed attempts\. Please try again in (\d+) minutes$/)
  if (locked) return translate('user.auth.retryMinutes', message, { minutes: locked[1] })
  return message
}

export function localizeAuthErrorResponse (response, translate) {
  const data = response?.data
  const url = String(response?.config?.url || '')
  if (!/^(?:https?:\/\/[^/]+)?\/api\/auth\//.test(url) || !data || typeof data !== 'object' || Array.isArray(data) || data.code === 1) {
    return data
  }
  // Preserve unknown server details and all authentication state; only known copy changes.
  const localized = { ...data }
  for (const field of ['msg', 'message', 'error']) {
    if (typeof data[field] === 'string') localized[field] = translateMessage(data[field], translate)
  }
  return localized
}
