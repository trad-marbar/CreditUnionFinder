import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  abortable,
  createFetchMock,
  deferred,
  directoryPayload,
  jsonResponse,
  rawCreditUnions,
  setTestUrl,
  type Deferred,
} from '../helpers'

const config = { apiBaseUrl: '/api', demoMode: false }
const allItems = rawCreditUnions(54)

function slicedDirectory(url: URL, total = 54) {
  const page = Number(url.searchParams.get('page') ?? '1')
  const perPage = Number(url.searchParams.get('per_page') ?? '9')
  const start = (page - 1) * perPage
  return jsonResponse(
    directoryPayload(allItems.slice(start, start + perPage), {
      page,
      per_page: perPage,
      total,
    }),
  )
}

describe('numbered pagination', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-16 renders numbered pagination with the current page marked, and hides it for one page', async () => {
    const { fetchImpl } = createFetchMock({ directory: (url) => slicedDirectory(url) })
    const view = render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(allItems[0].name)).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(within(nav).getByRole('button', { name: 'Next page' })).toBeEnabled()
    expect(within(nav).getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(Array.from(nav.querySelectorAll('.pagination__page')).map((page) => page.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
    ])
    view.unmount()

    const singlePage = createFetchMock({
      directory: () => jsonResponse(directoryPayload(allItems.slice(0, 3), { total: 3 })),
    })
    render(<App config={config} fetchImpl={singlePage.fetchImpl} />)
    expect(await screen.findAllByRole('article')).toHaveLength(3)
    expect(screen.queryByRole('navigation', { name: 'Directory pagination' })).not.toBeInTheDocument()
  })

  it('CUF-17 shows the exact page window for first, middle, and last current pages', async () => {
    const manyItems = rawCreditUnions(100)
    const cases: Array<[number, string[]]> = [
      [1, ['1', '2', '3', '4', '5', '…', '12']],
      [6, ['1', '…', '5', '6', '7', '…', '12']],
      [10, ['1', '…', '8', '9', '10', '11', '12']],
    ]

    for (const [page, expected] of cases) {
      setTestUrl(`/?page=${page}`)
      const { fetchImpl } = createFetchMock({
        directory: (url) => {
          const requested = Number(url.searchParams.get('page') ?? '1')
          const perPage = 9
          const start = (requested - 1) * perPage
          return jsonResponse(
            directoryPayload(manyItems.slice(start, start + perPage), {
              page: requested,
              per_page: perPage,
              total: 100,
            }),
          )
        },
      })
      const view = render(<App config={config} fetchImpl={fetchImpl} />)
      expect(await screen.findByText(manyItems[(page - 1) * 9].name)).toBeInTheDocument()
      const nav = screen.getByRole('navigation', { name: 'Directory pagination' })
      const rendered = Array.from(nav.querySelectorAll('.pagination__pages > *')).map(
        (item) => item.textContent,
      )
      expect(rendered).toEqual(expected)
      for (const ellipsis of Array.from(nav.querySelectorAll('.pagination__ellipsis'))) {
        expect(ellipsis.tagName).toBe('SPAN')
        expect(ellipsis).toHaveAttribute('aria-hidden', 'true')
      }
      expect(within(nav).getByRole('button', { name: `Page ${page}` })).toHaveAttribute('aria-current', 'page')
      expect(within(nav).queryByRole('button', { name: '…' })).not.toBeInTheDocument()
      view.unmount()
    }
  })

  it('CUF-18 moves with Next, a numbered page and Previous while keeping active filters', async () => {
    const user = userEvent.setup()
    setTestUrl('/?q=Harbor&state=CA&assets=over-1b&page=1')
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (url) => slicedDirectory(url),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(allItems[0].name)).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Directory pagination' })).getByRole('button', { name: 'Previous page' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(directoryCalls).toHaveLength(2))
    expect(directoryCalls[1].searchParams.get('q')).toBe('Harbor')
    expect(directoryCalls[1].searchParams.get('state')).toBe('CA')
    expect(directoryCalls[1].searchParams.get('min_assets')).toBe('1000000000')
    expect(directoryCalls[1].searchParams.get('page')).toBe('2')
    expect(await screen.findByText('Showing 10–18 of 54 credit unions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: allItems[9].name })).toBeInTheDocument()
    let nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    expect(within(nav).getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toBeEnabled()
    expect(within(nav).getByRole('button', { name: 'Next page' })).toBeEnabled()

    await user.click(within(nav).getByRole('button', { name: 'Page 4' }))
    await waitFor(() => expect(directoryCalls).toHaveLength(3))
    expect(directoryCalls[2].searchParams.get('page')).toBe('4')
    expect(directoryCalls[2].searchParams.get('q')).toBe('Harbor')
    expect(directoryCalls[2].searchParams.get('min_assets')).toBe('1000000000')
    expect(await screen.findByText('Showing 28–36 of 54 credit unions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: allItems[27].name })).toBeInTheDocument()

    nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    await user.click(within(nav).getByRole('button', { name: 'Previous page' }))
    await waitFor(() => expect(directoryCalls).toHaveLength(4))
    expect(directoryCalls[3].searchParams.get('page')).toBe('3')
    expect(directoryCalls[3].searchParams.get('state')).toBe('CA')
    expect(await screen.findByText('Showing 19–27 of 54 credit unions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: allItems[18].name })).toBeInTheDocument()
  })

  it('CUF-18 disables Next on the last page and Previous on the first page', async () => {
    setTestUrl('/?page=6')
    const { fetchImpl } = createFetchMock({ directory: (url) => slicedDirectory(url) })
    const view = render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(allItems[45].name)).toBeInTheDocument()
    let nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    expect(within(nav).getByRole('button', { name: 'Next page' })).toBeDisabled()
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toBeEnabled()
    expect(within(nav).getByRole('button', { name: 'Page 6' })).toHaveAttribute('aria-current', 'page')
    view.unmount()

    setTestUrl('/')
    const first = createFetchMock({ directory: (url) => slicedDirectory(url) })
    render(<App config={config} fetchImpl={first.fetchImpl} />)
    expect(await screen.findByText(allItems[0].name)).toBeInTheDocument()
    nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(within(nav).getByRole('button', { name: 'Next page' })).toBeEnabled()
  })

  it('CUF-19 recovers to page 1 with the same filters when a successful response echoes an out-of-range page', async () => {
    setTestUrl('/?q=Harbor&state=CA&assets=over-1b&page=7')
    let recovered: Deferred<Response> | null = null
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (_url, init, call = 1) => {
        if (call === 1) {
          return jsonResponse(
            directoryPayload([], { page: 7, per_page: 9, total: 54, total_pages: 6 }),
          )
        }
        recovered = deferred<Response>()
        return abortable(recovered.promise, init?.signal)
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    await waitFor(() => expect(directoryCalls).toHaveLength(2))
    const recoveredRequest = directoryCalls[1].searchParams
    expect(recoveredRequest.get('q')).toBe('Harbor')
    expect(recoveredRequest.get('state')).toBe('CA')
    expect(recoveredRequest.get('min_assets')).toBe('1000000000')
    expect(recoveredRequest.get('page')).toBe('1')
    expect(recoveredRequest.get('per_page')).toBe('9')

    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Showing .* of .* credit union/)).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading credit unions…')
    expect(window.location.search).toBe('?q=Harbor&state=CA&assets=over-1b')
    expect(recovered).not.toBeNull()

    await act(async () => {
      recovered?.resolve(
        jsonResponse(
          directoryPayload(allItems.slice(0, 9), { page: 1, per_page: 9, total: 54, total_pages: 6 }),
        ),
      )
    })

    expect(await screen.findByText('Showing 1–9 of 54 credit unions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: allItems[0].name })).toBeInTheDocument()
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
  })
})
