import store from '@/store'
import storage from 'store'
import {
  ACCESS_TOKEN,
  APP_LANGUAGE,
  SIDEBAR_TYPE,
  TOGGLE_CONTENT_WIDTH,
  TOGGLE_FIXED_HEADER,
  TOGGLE_FIXED_SIDEBAR, TOGGLE_HIDE_HEADER,
  TOGGLE_LAYOUT, TOGGLE_NAV_THEME, TOGGLE_WEAK,
  TOGGLE_COLOR, TOGGLE_MULTI_TAB
} from '@/store/mutation-types'
import { printANSI } from '@/utils/screenLog'
import defaultSettings from '@/config/defaultSettings'
import { getStoredThemeColor } from '@/utils/themePreference'

const SIDEBAR_LAYOUT_VERSION_KEY = 'qd-sidebar-layout-version'
const SIDEBAR_LAYOUT_VERSION = 1

export default function Initializer () {
  printANSI()

  const nextLayout = defaultSettings.layout
  const savedTheme = storage.get(TOGGLE_NAV_THEME)
  const validThemes = ['light', 'dark', 'realdark']
  const nextTheme = validThemes.includes(savedTheme) ? savedTheme : defaultSettings.navTheme
  const nextColor = getStoredThemeColor(defaultSettings.primaryColor)
  store.commit(TOGGLE_LAYOUT, nextLayout)
  store.commit(TOGGLE_FIXED_HEADER, storage.get(TOGGLE_FIXED_HEADER, defaultSettings.fixedHeader))
  store.commit(TOGGLE_FIXED_SIDEBAR, storage.get(TOGGLE_FIXED_SIDEBAR, defaultSettings.fixSiderbar))
  const savedContentWidth = storage.get(TOGGLE_CONTENT_WIDTH, defaultSettings.contentWidth)
  store.commit(TOGGLE_CONTENT_WIDTH, nextLayout === 'topmenu' ? defaultSettings.contentWidth : savedContentWidth)
  store.commit(TOGGLE_HIDE_HEADER, storage.get(TOGGLE_HIDE_HEADER, defaultSettings.autoHideHeader))
  store.commit(TOGGLE_NAV_THEME, nextTheme)
  store.commit(TOGGLE_WEAK, storage.get(TOGGLE_WEAK, defaultSettings.colorWeak))
  store.commit(TOGGLE_COLOR, nextColor)
  store.commit(TOGGLE_MULTI_TAB, storage.get(TOGGLE_MULTI_TAB, defaultSettings.multiTab))
  const defaultCollapsed = typeof window !== 'undefined' && window.innerWidth <= 1440
  const hasCurrentSidebarLayout = storage.get(SIDEBAR_LAYOUT_VERSION_KEY) === SIDEBAR_LAYOUT_VERSION
  store.commit(SIDEBAR_TYPE, hasCurrentSidebarLayout
    ? storage.get(SIDEBAR_TYPE, defaultCollapsed)
    : defaultCollapsed)
  storage.set(SIDEBAR_LAYOUT_VERSION_KEY, SIDEBAR_LAYOUT_VERSION)
  let token = storage.get(ACCESS_TOKEN)
  if (token && typeof token !== 'string') {
    token = token.token || token.value || (typeof token === 'object' ? null : token)
  }
  token = typeof token === 'string' ? token : null
  store.commit('SET_TOKEN', token)

  store.dispatch('setLang', storage.get(APP_LANGUAGE, 'en-US'))

  // Fire-and-forget: pull brand / legal / contact config from backend so the
  // sidebar footer, login page, version label and legal modals reflect the
  // current deployment.  Errors are swallowed inside the action and we fall
  // back to the cached / default brand values, so this can never block boot.
  store.dispatch('LoadBrandConfig').catch(() => {})

  // Fire-and-forget: pull broker x market policy so the strategy / bot
  // wizards can disable incompatible options before the user submits.
  // Cached in sessionStorage; backend is still the source of truth and
  // re-validates every create/update/execute call.
  store.dispatch('LoadBrokerMarketPolicy').catch(() => {})

  // last step
}
