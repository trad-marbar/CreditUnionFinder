import { expect, test } from '@playwright/test'

const PROD_URL = 'http://127.0.0.1:4173'

test.describe('demo directory', () => {
  test('CUF-20 the demo banner is persistent and results come from the local list and facets endpoints', async ({
    page,
  }) => {
    const apiRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.startsWith('/api/')) apiRequests.push(`${url.pathname}${url.search}`)
    })

    await page.goto('/')

    await expect(page.locator('.cu-card')).toHaveCount(9)
    await expect(page.locator('.cu-card__name').first()).toHaveText('Acorn & Elm Credit Union')
    const banner = page.locator('.demo-banner')
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('Demo data')
    await expect(banner).toContainText('Sample credit unions, not live NCUA records.')

    await page.locator('.site-footer').scrollIntoViewIfNeeded()
    await expect(banner).toBeInViewport()

    expect(apiRequests[0]).toBe('/api/v1/credit-unions?sort=name&page=1&per_page=9')
    expect(apiRequests.some((request) => request.startsWith('/api/v1/facets'))).toBe(true)
  })

  test('walks browse, facets, asset tiers, empty state, clear, search, pagination, and reload', async ({
    page,
  }) => {
    await page.goto('/')
    const cards = page.locator('.cu-card')
    const names = page.locator('.cu-card__name')
    const summary = page.locator('.results__summary')

    await expect(cards).toHaveCount(9)
    await expect(summary).toHaveText('Showing 1–9 of 64 credit unions')
    await expect(names.nth(0)).toHaveText('Acorn & Elm Credit Union')
    await expect(cards.nth(0)).toContainText('Community membership')
    await expect(cards.nth(0)).toContainText('Member rating')
    await expect(cards.nth(0)).toContainText('Languages')
    await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled()

    const stateSelect = page.getByLabel('State')
    await expect(stateSelect.locator('option', { hasText: 'California (4)' })).toHaveCount(1)
    await stateSelect.selectOption('CA')
    await expect(summary).toHaveText('Showing 1–4 of 4 credit unions')
    await expect(cards).toHaveCount(4)

    await page.getByLabel('Asset size').selectOption('over-1b')
    await expect(page.getByRole('heading', { name: 'No credit unions found' })).toBeVisible()
    await expect(page.locator('.empty-state')).toContainText('0 credit unions found.')
    await expect(cards).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Directory pagination' })).toHaveCount(0)

    await page.locator('.empty-state').getByRole('button', { name: 'Clear all filters' }).click()
    await expect(summary).toHaveText('Showing 1–9 of 64 credit unions')
    await expect(cards).toHaveCount(9)
    await expect(stateSelect).toHaveValue('')
    await expect(page.getByLabel('Asset size')).toHaveValue('all')

    const search = page.getByLabel('Search by name or city')
    await search.fill('Harbor')
    await expect(summary).toHaveText('Showing 1–3 of 3 credit unions')
    await expect(names).toHaveText([
      'Beacon Harbor Credit Union',
      'Clearwater Harbor Credit Union',
      'Harborlight Community Credit Union',
    ])
    await expect(page).toHaveURL(/q=Harbor/)

    await search.fill('')
    await expect(summary).toHaveText('Showing 1–9 of 64 credit unions')
    await page.getByRole('button', { name: 'Next page' }).click()
    await expect(summary).toHaveText('Showing 10–18 of 64 credit unions')
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveURL(/page=2/)

    await page.reload()
    await expect(summary).toHaveText('Showing 10–18 of 64 credit unions')
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  })

  test('walks the honest error state and recovery with Try again', async ({ page }) => {
    let shouldFail = true
    await page.route(/\/api\/v1\/credit-unions(?:\?.*)?$/, async (route) => {
      if (shouldFail) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'timeout', message: 'Temporarily unavailable.', details: {} },
          }),
        })
        return
      }
      await route.continue()
    })

    await page.goto('/')
    const alert = page.getByRole('alert')
    await expect(alert).toBeVisible()
    await expect(alert).toContainText("We couldn't load credit unions")
    await expect(page.getByRole('heading', { name: 'No credit unions found' })).toHaveCount(0)
    await expect(page.locator('.cu-card')).toHaveCount(0)

    shouldFail = false
    await alert.getByRole('button', { name: 'Try again' }).click()
    await expect(page.locator('.cu-card')).toHaveCount(9)
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('production preview', () => {
  test('CUF-21 calls the configured /api with no demo banner or bundled sample records, and errors honestly without a backend', async ({
    page,
  }) => {
    const apiRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.startsWith('/api/')) apiRequests.push(`${url.pathname}${url.search}`)
    })

    await page.goto(`${PROD_URL}/`)

    const alert = page.getByRole('alert')
    await expect(alert).toBeVisible()
    await expect(alert).toContainText("We couldn't load credit unions")
    await expect(page.locator('.demo-banner')).toHaveCount(0)
    await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Acorn & Elm Credit Union')).toHaveCount(0)
    expect(apiRequests).toContain('/api/v1/credit-unions?sort=name&page=1&per_page=9')

    const bundledJavaScript = await page.evaluate(async () => {
      const scripts = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => name.endsWith('.js'))
      const bodies = await Promise.all(
        scripts.map(async (script) => (await fetch(script)).text()),
      )
      return bodies.join('\n')
    })
    expect(bundledJavaScript).not.toContain('Acorn & Elm Credit Union')
    expect(bundledJavaScript).not.toContain('Harborlight Community Credit Union')
    expect(bundledJavaScript).not.toContain('sampleCreditUnions')
  })
})
