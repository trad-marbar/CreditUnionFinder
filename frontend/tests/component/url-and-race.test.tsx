import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  SAMPLE_CREDIT_UNIONS,
  createFetchMock,
  deferred,
  directoryPayload,
  facetsPayload,
  jsonResponse,
  rawCreditUnion,
  rawCreditUnions,
  setTestUrl,
} from '../helpers'

const config = { apiBaseUrl: '/api', demoMode: false }

describe('clear filters, latest request wins, and URL state', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-12 clears toolbar filters and requests the default first page again', async () => {
    const user = userEvent.setup()
    setTestUrl('/?q=Harborlight&state=ME&assets=over-1b&page=2')
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (url) => {
        const page = Number(url.searchParams.get('page') ?? '1')
        return page === 2
          ? jsonResponse(directoryPayload(rawCreditUnions(3, 9), { page: 2, total: 12 }))
          : jsonResponse(directoryPayload(rawCreditUnions(9), { total: 12 }))
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(rawCreditUnions(3, 9)[0].name)).toBeInTheDocument()
    expect(directoryCalls).toHaveLength(1)
    expect(directoryCalls[0].searchParams.get('q')).toBe('Harborlight')

    const clearButton = screen.getByRole('button', { name: 'Clear all filters' })
    expect(clearButton).toBeEnabled()
    await user.click(clearButton)

    expect(screen.getByLabelText('Search by name or city')).toHaveValue('')
    expect(screen.getByLabelText('State')).toHaveValue('')
    expect(screen.getByLabelText('Asset size')).toHaveValue('all')

    await waitFor(() => expect(directoryCalls).toHaveLength(2), { timeout: 1500 })
    expect(Array.from(directoryCalls[1].searchParams.entries())).toEqual([
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(window.location.search).toBe('')
    expect(await screen.findByText('Showing 1–9 of 12 credit unions')).toBeInTheDocument()
  })

  it('CUF-12 clears every filter from the empty state and restores the default results', async () => {
    const user = userEvent.setup()
    setTestUrl('/?q=nowhere&state=AK&assets=under-100m')
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (_url, _init, call = 1) =>
        call === 1
          ? jsonResponse(directoryPayload([], { total: 0 }))
          : jsonResponse(directoryPayload(rawCreditUnions(9), { total: 9 })),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    await screen.findByRole('heading', { name: 'No credit unions found' })
    const emptyState = document.querySelector('.empty-state') as HTMLElement
    expect(within(emptyState).getByText('“nowhere”')).toBeInTheDocument()
    expect(within(emptyState).getByText('Alaska')).toBeInTheDocument()
    expect(within(emptyState).getByText('Under $100M')).toBeInTheDocument()

    await user.click(within(emptyState).getByRole('button', { name: 'Clear all filters' }))

    await waitFor(() => expect(directoryCalls).toHaveLength(2), { timeout: 1500 })
    expect(Array.from(directoryCalls[1].searchParams.entries())).toEqual([
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(screen.getByLabelText('State')).toHaveValue('')
    expect(screen.getByLabelText('Asset size')).toHaveValue('all')
    expect(await screen.findAllByRole('article')).toHaveLength(9)
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
  })

  it('CUF-13 aborts and ignores a superseded response so only the latest query renders, without an error', async () => {
    const user = userEvent.setup()
    const initialItems = rawCreditUnions(3)
    const beta = rawCreditUnion(50, { name: 'Beta Bloom Credit Union' })
    const alphaDeferred = deferred<Response>()
    let alphaSignal: AbortSignal | null | undefined
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (_url, init, call = 1) => {
        if (call === 1) return jsonResponse(directoryPayload(initialItems))
        if (call === 2) {
          alphaSignal = init?.signal
          // Simulates a transport that ignores the abort and settles late.
          return alphaDeferred.promise
        }
        return jsonResponse(directoryPayload([beta]))
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(initialItems[0].name)).toBeInTheDocument()

    const input = screen.getByLabelText('Search by name or city')
    await user.type(input, 'alpha')
    await waitFor(() => expect(directoryCalls).toHaveLength(2), { timeout: 1500 })
    expect(alphaSignal?.aborted).toBe(false)

    fireEvent.change(input, { target: { value: 'beta' } })
    await waitFor(() => expect(alphaSignal?.aborted).toBe(true))
    await waitFor(() => expect(directoryCalls).toHaveLength(3), { timeout: 1500 })
    expect(directoryCalls[2].searchParams.get('q')).toBe('beta')
    expect(await screen.findByText(beta.name)).toBeInTheDocument()

    await act(async () => {
      alphaDeferred.resolve(
        jsonResponse(directoryPayload([rawCreditUnion(51, { name: 'Stale Alpha Credit Union' })])),
      )
      await Promise.resolve()
    })

    expect(screen.getByText(beta.name)).toBeInTheDocument()
    expect(screen.queryByText('Stale Alpha Credit Union')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('CUF-14 restores filters and page from the URL and writes each change back to it', async () => {
    const user = userEvent.setup()
    setTestUrl('/?q=Portland&state=ME&assets=100m-500m&page=2')
    const { fetchImpl, directoryCalls } = createFetchMock({
      facets: () => jsonResponse(facetsPayload()),
      directory: (url) => {
        const page = Number(url.searchParams.get('page') ?? '1')
        return page === 2
          ? jsonResponse(directoryPayload([rawCreditUnion(9)], { page: 2, total: 10 }))
          : jsonResponse(directoryPayload(SAMPLE_CREDIT_UNIONS))
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(rawCreditUnion(9).name)).toBeInTheDocument()

    const input = screen.getByLabelText('Search by name or city')
    const stateSelect = screen.getByLabelText('State')
    const assetSelect = screen.getByLabelText('Asset size')
    expect(input).toHaveValue('Portland')
    expect(stateSelect).toHaveValue('ME')
    expect(assetSelect).toHaveValue('100m-500m')

    const first = directoryCalls[0].searchParams
    expect(first.get('q')).toBe('Portland')
    expect(first.get('state')).toBe('ME')
    expect(first.get('min_assets')).toBe('100000000')
    expect(first.get('max_assets')).toBe('499999999')
    expect(first.get('page')).toBe('2')
    expect(window.location.search).toBe('?q=Portland&state=ME&assets=100m-500m&page=2')

    await user.selectOptions(stateSelect, 'CA')
    await waitFor(() => expect(directoryCalls).toHaveLength(2))
    expect(directoryCalls[1].searchParams.get('state')).toBe('CA')
    expect(directoryCalls[1].searchParams.get('page')).toBe('1')
    let url = new URLSearchParams(window.location.search)
    expect(url.get('q')).toBe('Portland')
    expect(url.get('state')).toBe('CA')
    expect(url.get('assets')).toBe('100m-500m')
    expect(url.has('page')).toBe(false)

    await user.selectOptions(assetSelect, 'over-1b')
    await waitFor(() => expect(directoryCalls).toHaveLength(3))
    expect(directoryCalls[2].searchParams.get('min_assets')).toBe('1000000000')
    expect(directoryCalls[2].searchParams.has('max_assets')).toBe(false)
    url = new URLSearchParams(window.location.search)
    expect(url.get('assets')).toBe('over-1b')
    expect(url.has('page')).toBe(false)

    fireEvent.change(input, { target: { value: 'Harbor' } })
    await waitFor(() => expect(new URLSearchParams(window.location.search).get('q')).toBe('Harbor'))
    await waitFor(() => expect(directoryCalls).toHaveLength(4), { timeout: 1500 })
    const last = directoryCalls[3].searchParams
    expect(last.get('q')).toBe('Harbor')
    expect(last.get('state')).toBe('CA')
    expect(last.get('min_assets')).toBe('1000000000')
    expect(last.get('page')).toBe('1')
  })

  it('CUF-15 replaces invalid URL parameters with defaults and never sends them to the API', async () => {
    setTestUrl(`/?q=${'x'.repeat(81)}&state=ZZ&assets=gold&page=99999`)
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: () => jsonResponse(directoryPayload(rawCreditUnions(3))),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findAllByRole('article')).toHaveLength(3)

    expect(directoryCalls).toHaveLength(1)
    expect(Array.from(directoryCalls[0].searchParams.entries())).toEqual([
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(screen.getByLabelText('Search by name or city')).toHaveValue('')
    expect(screen.getByLabelText('State')).toHaveValue('')
    expect(screen.getByLabelText('Asset size')).toHaveValue('all')
    expect(window.location.search).toBe('')
  })
})
