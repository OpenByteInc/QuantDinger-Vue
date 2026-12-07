import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import messages from '../../src/locales/lang/backtest-chat.js'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const { chromium } = playwright.default || playwright
const base = process.env.BACKTEST_QA_URL || 'http://127.0.0.1:8026/tests/fixtures/backtest-research.html'
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || chromium.executablePath() })
const output = await fs.mkdtemp(path.join(os.tmpdir(), 'qd-backtest-locales-'))
const errors = []
const forbidden = []
const passed = []
const page = await browser.newPage()
page.on('pageerror', error => errors.push(error.message))
await page.route('**/*', async route => {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/') || request.method() !== 'GET') {
    forbidden.push(request.url())
    await route.abort()
  } else {
    await route.continue()
  }
})

try {
  for (const lang of Object.keys(messages)) {
    for (const theme of ['light', 'dark']) {
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(`${base}?lang=${lang}&theme=${theme}&failure=unknown`)
        await page.locator('.backtest-experiment').nth(2).waitFor()
        await page.locator('.backtest-experiment details').first().evaluate(element => { element.open = true })
        assert.equal(await page.locator('html').getAttribute('dir'), lang === 'ar-SA' ? 'rtl' : 'ltr')
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${lang}/${theme}/${width}: page overflow`)
        const label = messages[lang]['backtestChat.experimentStart']
        const start = page.getByRole('button', { name: label, exact: true })
        await start.click()
        const confirm = page.locator('.experiment-confirm:visible')
        await confirm.waitFor()
        assert.ok((await confirm.innerText()).includes(messages[lang]['backtestChat.experimentConfirm']))
        const overflow = await page.locator('.backtest-experiment button, .experiment-confirm:visible .ant-btn').evaluateAll(elements => elements.filter(element => element.scrollWidth > element.clientWidth + 1).map(element => element.textContent))
        assert.deepEqual(overflow, [], `${lang}/${theme}/${width}: clipped buttons`)
        const box = await confirm.boundingBox()
        assert.ok(box.x >= -1 && box.x + box.width <= width + 1, `${lang}/${theme}/${width}: confirmation overflow`)
        if (width === 390 && ['ar-SA', 'de-DE', 'th-TH', 'zh-CN'].includes(lang)) {
          await page.screenshot({ path: path.join(output, `${lang}-${theme}.png`), fullPage: true, animations: 'disabled' })
        }
        const cancel = confirm.locator('.ant-btn:not(.ant-btn-primary)')
        assert.equal((await cancel.innerText()).replace(/\s/g, ''), messages[lang]['backtestChat.experimentCancel'].replace(/\s/g, ''))
        await cancel.click()
        assert.equal(await page.locator('.backtest-experiment[aria-busy=true]').count(), 0)
        passed.push(`${lang}/${theme}/${width}`)
      }
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(forbidden, [])
  console.log(JSON.stringify({ output, cases: passed.length, errors, forbidden }, null, 2))
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true, animations: 'disabled' })
  console.error(JSON.stringify({ output, passed, errors, forbidden, failure: error.stack }, null, 2))
  process.exitCode = 1
} finally {
  await browser.close()
}
