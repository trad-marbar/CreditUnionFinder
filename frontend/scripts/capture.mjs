import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const baseUrl = process.env.CAPTURE_URL ?? 'http://127.0.0.1:5174'
const outputDir = resolve(process.cwd(), 'docs/screenshots')
mkdirSync(outputDir, { recursive: true })

const browser = await chromium.launch()
const capture = async (name, viewport, action, { fullPage = false } = {}) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await action(page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outputDir, `${name}.png`), fullPage })
  console.log(`captured ${name}.png`)
  await context.close()
}

const demoHome = async (page) => {
  await page.goto(baseUrl)
  await page.locator('article.cu-card').first().waitFor()
}

const scrollToResults = async (page) => {
  await page.evaluate(() => {
    document.getElementById('directory-results')?.scrollIntoView({ block: 'start' })
  })
  await page.waitForTimeout(150)
}

try {
  await capture('desktop-home', { width: 1440, height: 1000 }, demoHome)
  await capture('desktop-full', { width: 1440, height: 1000 }, demoHome, { fullPage: true })
  await capture('desktop-results', { width: 1440, height: 1000 }, async (page) => {
    await demoHome(page)
    await scrollToResults(page)
  })
  await capture(
    'desktop-empty',
    { width: 1440, height: 1000 },
    async (page) => {
      await page.goto(`${baseUrl}/?state=CA&assets=over-1b`)
      await page.locator('.empty-state').waitFor()
      await page.evaluate(() => {
        document.querySelector('.empty-state')?.scrollIntoView({ block: 'center' })
      })
    },
  )
  await capture('desktop-loading', { width: 1440, height: 1000 }, async (page) => {
    let release
    const gate = new Promise((resolveGate) => {
      release = resolveGate
    })
    await page.route(/\/api\/v1\/credit-unions(?:\?.*)?$/, async (route) => {
      await gate
      await route.continue()
    })
    await page.goto(baseUrl)
    await page.locator('.status-line').waitFor()
    await scrollToResults(page)
    await page.screenshot({ path: resolve(outputDir, 'desktop-loading.png') })
    console.log('captured desktop-loading.png')
    release()
  })
  await capture('desktop-error', { width: 1440, height: 1000 }, async (page) => {
    await page.route(/\/api\/v1\/credit-unions(?:\?.*)?$/, async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: { code: 'timeout', message: 'Temporarily unavailable.', details: {} },
        }),
      })
    })
    await page.goto(baseUrl)
    await page.locator('.error-state').waitFor()
    await page.evaluate(() => {
      document.querySelector('.error-state')?.scrollIntoView({ block: 'center' })
    })
  })
  await capture('mobile-home', { width: 360, height: 800 }, demoHome)
  await capture('mobile-full', { width: 360, height: 800 }, demoHome, { fullPage: true })
  await capture('mobile-results', { width: 360, height: 800 }, async (page) => {
    await demoHome(page)
    await scrollToResults(page)
  })
  await capture('mobile-empty', { width: 360, height: 800 }, async (page) => {
    await page.goto(`${baseUrl}/?state=CA&assets=over-1b`)
    await page.locator('.empty-state').waitFor()
    await page.evaluate(() => {
      document.querySelector('.empty-state')?.scrollIntoView({ block: 'start' })
    })
  })
  await capture('tablet-results', { width: 768, height: 1000 }, async (page) => {
    await demoHome(page)
    await scrollToResults(page)
  })
} finally {
  await browser.close()
}
