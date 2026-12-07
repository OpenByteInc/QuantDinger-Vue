import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { watchlistMarketCounts, filterWatchlistMarket } from '../../src/utils/watchlistAssets.js'
import messages from '../../src/locales/lang/watchlist-assets.js'

const rows = [
  { market: 'Futures', symbol: 'MESZ26' },
  { market: 'Crypto', symbol: 'QQQ/USDT' },
  { market: 'USStock', symbol: 'QQQ' },
  { market: 'Crypto', symbol: 'BTC/USDT' },
  { market: 'HKStock', symbol: '00700' }
]

test('market tabs show deterministic counts without empty markets', () => {
  assert.deepEqual(watchlistMarketCounts(rows), [
    { market: 'all', count: 5 }, { market: 'Crypto', count: 2 },
    { market: 'USStock', count: 1 }, { market: 'HKStock', count: 1 }, { market: 'Futures', count: 1 }
  ])
  assert.deepEqual(watchlistMarketCounts([]), [{ market: 'all', count: 0 }])
})

test('filter preserves source ordering and separates crypto equity derivatives', () => {
  assert.equal(filterWatchlistMarket(rows), rows)
  assert.deepEqual(filterWatchlistMarket(rows, 'Crypto'), [rows[1], rows[3]])
  assert.deepEqual(filterWatchlistMarket(rows, 'USStock'), [rows[2]])
  assert.deepEqual(filterWatchlistMarket(rows, 'Forex'), [])
  assert.equal(rows.length, 5)
})

test('new or unknown markets are reachable and copy is localized everywhere', () => {
  assert.deepEqual(watchlistMarketCounts([{ market: 'NewMarket', symbol: 'ABC' }])[1], { market: 'NewMarket', count: 1 })
  for (const locale of Object.values(messages)) {
    assert.ok(locale['watchlistAssets.allMarkets'])
    assert.ok(locale['watchlistAssets.marketFilter'])
  }
})

test('market selection remains separate from research context and deleted categories reset', () => {
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  const watcher = source.match(/watchlistMarkets \(tabs\) \{([\s\S]*?)\n    \}/)[1]
  const state = { watchlistMarket: 'Crypto' }
  new Function('tabs', watcher).call(state, watchlistMarketCounts([]))
  assert.equal(state.watchlistMarket, 'all')
  assert.match(source, /filterWatchlistMarket\(this.watchlist, this.watchlistMarket\)/)
  assert.match(source, /@click="watchlistMarket = tab.market"/)
  assert.match(source, /@keydown="navigateWatchlistMarkets/)
})
