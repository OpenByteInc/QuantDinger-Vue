
const BUILD_APP_VERSION = typeof APP_VERSION !== 'undefined' ? APP_VERSION : '0.0.0-dev'
export const DEFAULT_PRIMARY_COLOR = '#1890FF'

export default {
  /** Web UI release label (footer, docs cross-reference). */
  appVersion: BUILD_APP_VERSION,
  navTheme: 'realdark', // theme for nav menu
  primaryColor: DEFAULT_PRIMARY_COLOR,
  layout: 'sidemenu', // nav menu position: `sidemenu` or `topmenu`
  contentWidth: 'Fluid', // layout of content: `Fluid` or `Fixed`, only works when layout is topmenu
  fixedHeader: true,
  fixSiderbar: true, // sticky sidebar
  multiTab: true, // keep page workspaces available while switching top navigation
  colorWeak: false,
  menu: {
    locale: true
  },
  title: 'QuantDinger',
  pwa: false,
  iconfontUrl: '',
  production: process.env.NODE_ENV === 'production' && process.env.VUE_APP_PREVIEW !== 'true'

}
