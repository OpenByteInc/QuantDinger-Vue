import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { formatCreditBalance } from '../../src/utils/creditBalance.js'

const read = path => fs.readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')
const routerSource = read('config/router.config.js')
const routerContext = { BasicLayout: {}, UserLayout: {}, BlankLayout: {} }
vm.runInNewContext(routerSource.replace(/^import .*$/gm, '').replace(/export const /g, 'var '), routerContext)
const routes = routerContext.asyncRouterMap[0].children

test('legacy admin links redirect into their parent pages without sidebar entries', () => {
  for (const [name, path, queryKey, queryValue] of [
    ['AgentTokens', '/user-manage', 'tab', 'agents'],
    ['AiSkills', '/settings', 'section', 'ai_skills']
  ]) {
    const route = routes.find(item => item.name === name)
    assert.equal(route.hidden, true)
    assert.equal(route.meta.permission[0], 'admin')
    const target = route.redirect({ query: { retained: 'yes' } })
    assert.equal(target.path, path)
    assert.equal(target.query[queryKey], queryValue)
    assert.equal(target.query.retained, 'yes')
  }
  assert.equal(routes.find(item => item.name === 'AgentTokens').meta.capability, 'agent_gateway_enabled')
})

const userSource = read('views/user-manage/index.vue')
const context = { formatCreditBalance, baseMixin: {}, mapGetters: () => ({}) }
const script = userSource.match(/<script>([\s\S]*?)<\/script>/)[1]
vm.runInNewContext(script.replace(/^import .*$/gm, '').replace('export default', 'var component ='), context)
const options = context.component

test('agent deep links respect capability and reset when leaving the agent tab', () => {
  const state = { $route: { query: { tab: 'agents' } }, agentGatewayEnabled: true, activeTab: 'users' }
  options.methods.applyAgentRouteTab.call(state)
  assert.equal(state.activeTab, 'agents')
  state.agentGatewayEnabled = false
  options.methods.applyAgentRouteTab.call(state)
  assert.equal(state.activeTab, 'users')
  state.activeTab = 'agents'
  state.$route.query = {}
  options.methods.applyAgentRouteTab.call(state)
  assert.equal(state.activeTab, 'users')
})

test('agent tab navigation updates only the tab query and preserves other filters', () => {
  let target
  const state = { $route: { query: { filter: 'existing' } }, $router: { replace: value => { target = value } } }
  options.methods.handleTabChange.call(state, 'agents')
  assert.equal(target.query.tab, 'agents')
  assert.equal(target.query.filter, 'existing')
  state.$route.query = target.query
  options.methods.handleTabChange.call(state, 'users')
  assert.equal(target.query.tab, undefined)
  assert.equal(target.query.filter, 'existing')
})

test('AI statement deep link survives reload and leaves without resetting other tabs', () => {
  let target
  const state = { activeTab: 'users', $route: { query: { tab: 'ai-usage', filter: 'existing' } }, $router: { replace: value => { target = value } } }
  options.methods.applyAgentRouteTab.call(state)
  assert.equal(state.activeTab, 'ai-usage')
  options.methods.handleTabChange.call(state, 'users')
  assert.equal(target.query.tab, undefined)
  assert.equal(target.query.filter, 'existing')
  state.$route.query = target.query
  options.methods.applyAgentRouteTab.call(state)
  assert.equal(state.activeTab, 'users')
})

test('embedded admin pages reuse localized labels and omit unrelated save actions', () => {
  const settings = read('views/settings/index.vue')
  assert.match(userSource, /v-if="agentGatewayEnabled" key="agents" :tab="\$t\('menu.agentTokens'\)"/)
  assert.match(settings, /title: this\.\$t\('menu.aiSkills'\)/)
  assert.match(settings, /<ai-skills v-else-if="activeGroupKey === 'ai_skills'"/)
  assert.match(settings, /!\['market_catalog', 'ai_skills'\]\.includes\(activeGroupKey\)/)
  assert.match(settings, /activeGroupKey !== 'ai' \|\| aiSettingsTab === 'advanced'/)
})
