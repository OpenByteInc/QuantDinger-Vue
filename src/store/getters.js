import { resolvePrimaryColor } from '../config/defaultSettings.js'

const getters = {
  isMobile: state => state.app.isMobile,
  lang: state => state.app.lang,
  theme: state => state.app.theme,
  color: state => state.app.color,
  workspaceAccent: state => resolvePrimaryColor(state.app.color, state.app.theme),
  token: state => state.user.token,
  avatar: state => state.user.avatar,
  nickname: state => state.user.name,
  welcome: state => state.user.welcome,
  roles: state => state.user.roles,
  userInfo: state => state.user.info,
  addRouters: state => state.permission.addRouters,
  multiTab: state => state.app.multiTab,
  brandConfig: state => state.brand.config,
  brokerMarketPolicy: state => state.policy.config,
  featureConfig: state => state.features.config
}

export default getters
