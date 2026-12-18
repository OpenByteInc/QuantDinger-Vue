<template>
  <div
    id="userLayout"
    class="user-layout-wrapper"
    :style="{ '--login-accent': loginPalette.fill, '--primary-foreground': loginPalette.ink, '--login-hover': loginPalette.hover }"
  >
    <div class="auth-shell">
      <section class="brand-panel">
        <a href="/" class="brand-link" :aria-label="brandName">
          <brand-identity :name="brandName" theme="dark" :wide-logo="loginRemoteLogo" />
        </a>
        <div class="brand-story">
          <h1>{{ $t('user.login.hero.title') }}</h1>
          <p>{{ $t('user.login.hero.subtitle') }}</p>
        </div>
        <div class="brand-art">
          <market-landscape />
        </div>
      </section>

      <section class="access-panel">
        <div class="access-tools">
          <button
            class="theme-toggle"
            type="button"
            :aria-label="themeAction"
            :title="themeAction"
            @click="toggleTheme"
          >
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <g v-if="isDark">
                <circle cx="12" cy="12" r="4"/>
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
              </g>
              <path v-else d="M20.8 14a9 9 0 1 1-10.8-10.8A7.6 7.6 0 0 0 20.8 14Z"/>
            </svg>
          </button>
          <select-lang class="select-lang-trigger" />
        </div>
        <main class="main-content">
          <router-view />
        </main>
        <footer class="legal-footer">{{ brandConfig.copyright }}</footer>
      </section>
    </div>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import { TOGGLE_NAV_THEME } from '@/store/mutation-types'
import MarketLandscape from './MarketLandscape.vue'
import SelectLang from '@/components/SelectLang'
import BrandIdentity from '@/components/BrandIdentity'
import defaultSettings from '@/config/defaultSettings'
import { controlPalette } from '@/components/SettingDrawer/themeColor'

export default {
  name: 'UserLayout',
  components: {
    MarketLandscape,
    SelectLang,
    BrandIdentity
  },
  computed: {
    ...mapState({
      brandConfig: state => state.brand.config,
      isDark: state => ['dark', 'realdark'].includes(state.app.theme),
      appColor: (state, getters) => getters.workspaceAccent
    }),
    themeAction () {
      return this.$t(this.isDark ? 'app.setting.pagestyle.light' : 'app.setting.pagestyle.realdark')
    },
    loginPalette () {
      return controlPalette(this.themeAccent)
    },
    themeAccent () {
      return this.appColor || defaultSettings.primaryColor
    },
    brandName () {
      return (this.brandConfig && this.brandConfig.app_name) || defaultSettings.title
    },
    loginRemoteLogo () {
      return (this.brandConfig && this.brandConfig.logos && this.brandConfig.logos.dark) || ''
    }
  },
  methods: {
    toggleTheme () {
      this.$store.commit(TOGGLE_NAV_THEME, this.isDark ? 'light' : 'realdark')
    }
  },
  mounted () {
    document.body.classList.add('userLayout')
  },
  beforeDestroy () {
    document.body.classList.remove('userLayout')
  }
}
</script>

<style lang="less" scoped>
#userLayout {
  background: var(--qd-surface);
  color: var(--qd-text);
  --primary-color: var(--login-accent);
  --auth-panel: #fff;
  --auth-tint: #f2f2f2;
  --auth-stroke: #d9d9d9;

  body.dark & {
    --auth-panel: #141414;
    --auth-tint: #222;
    --auth-stroke: #393939;
    color-scheme: dark;
  }
}

.auth-shell {
  display: grid;
  grid-template-columns: minmax(0, 1.23fr) minmax(472px, 1fr);
  min-height: 100vh;
  min-height: 100dvh;
}

.brand-panel {
  --brand-gutter: clamp(40px, 5vw, 110px);
  display: flex;
  flex-direction: column;
  padding: clamp(24px, 4vh, 54px) var(--brand-gutter) 0;
  overflow: hidden;
  background: #0b0b0b;
  color: #fff;
  border-inline-end: 1px solid rgba(255,255,255,.08);
}

.brand-link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  margin-inline-start: -5px;
  ::v-deep .brand-identity__wide {
    width: auto !important;
    height: 54px !important;
    max-width: 204px !important;
    max-height: 54px !important;
  }
}

.brand-story {
  margin-top: clamp(48px, 10vh, 180px);
  text-wrap: balance;
  h1 {
    margin: 0;
    font-size: clamp(36px, ~"min(3.78vw, 6.6vh)", 78px);
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.035em;
    color: #fafafa;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  p {
    max-width: 32em;
    margin: 20px 0 0;
    color: #b5b5b5;
    font-size: clamp(15px, 1.13vw, 20px);
    line-height: 1.6;
  }
}

.brand-art {
  position: relative;
  flex: 1 0 32vh;
  margin-inline: calc(-1 * var(--brand-gutter));
}

.market-landscape {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  mask-image: linear-gradient(transparent, black 8%, black 86%, rgba(0,0,0,.12));
}

.access-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 28px clamp(32px, 3vw, 72px);
  background: var(--auth-panel);
}

.access-tools {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
  color: var(--qd-text-secondary);

  .theme-toggle, .select-lang-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 38px;
    min-width: 38px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-weight: 550;
    &:hover { background: var(--auth-tint); color: var(--qd-heading); }
    &:focus-visible { outline: 2px solid var(--qd-heading); }
  }

  .select-lang-trigger {
    gap: 7px;
    padding: 0 8px;
    font-size: 14px;
    ::v-deep .language-action-icon { font-size: 17px; }
  }

  &::before {
    content: '';
    order: 1;
    width: 1px;
    height: 16px;
    background: var(--qd-border);
  }
  .select-lang-trigger { order: 2; }
}

.main-content {
  margin: auto;
  width: 100%;
  max-width: 400px;
  padding-block: 36px;
}

.legal-footer {
  color: var(--qd-text-muted);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

@media (min-width: 941px) and (max-height: 780px) {
  .brand-story { margin-top: 7vh; }
  .main-content { padding-block: 24px; }
  .access-panel { padding-block: 16px; }
}

@media (max-width: 940px) {
  .auth-shell { grid-template-columns: 100%; grid-template-rows: auto 1fr; }
  .brand-panel {
    justify-content: center;
    padding: 12px 24px;
    min-height: 74px;
  }
  .brand-link ::v-deep .brand-identity__wide { max-width: 42vw !important; height: 50px !important; }
  .brand-story, .brand-art { display: none; }
  .access-tools {
    position: absolute;
    top: 18px;
    right: 18px;
    color: #eee;
    gap: 5px;
    &::before { background: #444; }
    .theme-toggle:hover, .select-lang-trigger:hover { background: #252525; color: #fff; }
  }
  .access-panel { padding: 0 24px 20px; }
  .main-content { padding-block: 38px; }
}
</style>
