const actions = {
  ai_charge: 'aiToken.ai_charge',
  ai_pending: 'aiToken.ai_pending',
  ai_no_charge: 'aiToken.ai_no_charge',
  ai_hold: 'aiToken.ai_hold',
  ai_release: 'aiToken.ai_release',
  consume: 'profile.creditsLog.actionConsume',
  recharge: 'profile.creditsLog.actionRecharge',
  admin_adjust: 'profile.creditsLog.actionAdjust',
  refund: 'profile.creditsLog.actionRefund',
  vip_grant: 'profile.creditsLog.actionVipGrant',
  vip_revoke: 'profile.creditsLog.actionVipRevoke',
  register_bonus: 'profile.creditsLog.actionRegisterBonus',
  referral_bonus: 'profile.creditsLog.actionReferralBonus',
  membership_purchase: 'profile.creditsLog.actionMembershipPurchase',
  credits_topup: 'creditTopup.title',
  membership_bonus: 'profile.creditsLog.actionMembershipBonus',
  membership_monthly: 'profile.creditsLog.actionMembershipMonthly',
  indicator_purchase: 'profile.creditsLog.actionIndicatorPurchase',
  indicator_sale: 'profile.creditsLog.actionIndicatorSale'
}

export function creditActionLabel (action, translate) {
  return Object.hasOwn(actions, action) ? translate(actions[action]) : action
}

export function ledgerAmount (value, locale) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  return Number(value).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 6 })
}
