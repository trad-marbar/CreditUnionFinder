import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'

const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core/axe.min.js')

interface AxeViolation {
  id: string
  impact: string | null
  help: string
  nodes: Array<{ target: unknown[] }>
}

interface AxeWindow extends Window {
  axe: {
    run(
      context: Document,
      options: Record<string, unknown>,
    ): Promise<{ violations: AxeViolation[] }>
  }
}

declare global {
  interface Window {
    axe?: AxeWindow['axe']
  }
}

test.describe('accessible responsive directory', () => {
  test('CUF-22 exposes accessible controls, keyboard pagination, visible focus, and no WCAG A/AA axe violations', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('.cu-card')).toHaveCount(9)

    await page.addScriptTag({ path: axePath })
    const violations = await page.evaluate(async () => {
      const axe = (window as AxeWindow).axe
      const result = await axe.run(document, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        },
      })
      return result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map((node) => node.target),
      }))
    })
    expect(violations).toEqual([])

    const search = page.getByLabel('Search by name or city')
    await search.focus()
    const searchFocus = await search.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        style: style.outlineStyle,
        width: Number.parseFloat(style.outlineWidth),
        color: style.outlineColor,
      }
    })
    expect(searchFocus.style).not.toBe('none')
    expect(searchFocus.width).toBeGreaterThanOrEqual(2)

    await page.keyboard.type('Harbor')
    const summary = page.locator('.results__summary')
    await expect(summary).toHaveText('Showing 1–3 of 3 credit unions')
    await expect(page.locator('.cu-card__name')).toHaveText([
      'Beacon Harbor Credit Union',
      'Clearwater Harbor Credit Union',
      'Harborlight Community Credit Union',
    ])

    await search.fill('')
    await expect(summary).toHaveText('Showing 1–9 of 64 credit unions')
    const next = page.getByRole('button', { name: 'Next page' })
    await next.focus()
    const buttonFocus = await next.evaluate((element) => {
      const style = getComputedStyle(element)
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
    })
    expect(buttonFocus.style).not.toBe('none')
    expect(buttonFocus.width).toBeGreaterThanOrEqual(2)
    await page.keyboard.press('Enter')
    await expect(summary).toHaveText('Showing 10–18 of 64 credit unions')
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  })

  test('CUF-23 has no horizontal overflow at 360, 768, and 1440 px and uses 1, 2, and 3 card columns', async ({
    page,
  }) => {
    const cases = [
      { width: 360, height: 800, columns: 1 },
      { width: 768, height: 900, columns: 2 },
      { width: 1440, height: 1000, columns: 3 },
    ]

    for (const viewport of cases) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/')
      await expect(page.locator('.cu-card')).toHaveCount(9)

      const metrics = await page.evaluate(() => {
        const grid = document.querySelector('.card-grid')
        if (!grid) throw new Error('Card grid not found')
        return {
          viewport: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
        }
      })

      expect(metrics.columns, `columns at ${viewport.width}px`).toBe(viewport.columns)
      expect(metrics.documentWidth, `document overflow at ${viewport.width}px`).toBeLessThanOrEqual(
        metrics.viewport,
      )
      expect(metrics.bodyWidth, `body overflow at ${viewport.width}px`).toBeLessThanOrEqual(
        metrics.viewport,
      )
    }
  })
})
