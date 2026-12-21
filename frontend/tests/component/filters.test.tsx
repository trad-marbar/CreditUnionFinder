import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import {
  SAMPLE_CREDIT_UNIONS,
  createFetchMock,
  directoryPayload,
  facetsPayload,
  jsonResponse,
  rawCreditUnion,
  rawCreditUnions,
  setTestUrl,
} from '../helpers'

const config = { apiBaseUrl: '/api', demoMode: false }
const failureBody = { error: { code: 'INTERNAL_ERROR', message: 'down', details: {} } }

describe('filters', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-08 waits 300 ms after the last keystroke, sends trimmed q, and resets to page 1', async () => {
    vi.useFakeTimers()
    try {
      setTestUrl('/?page=2')
      const portland = rawCreditUnion(0, {
        name: 'Portland People Credit Union',
        hq_city: 'Portland',
        hq_state: 'ME',
      })
      const { fetchImpl, directoryCalls } = createFetchMock({
        directory: (url) => {
          const page = Number(url.searchParams.get('page') ?? '1')
          if (url.searchParams.has('q')) return jsonResponse(directoryPayload([portland]))
          return page === 2
            ? jsonResponse(directoryPayload([rawCreditUnion(9)], { page: 2, total: 10 }))
            : jsonResponse(directoryPayload(rawCreditUnions(9), { total: 10 }))
        },
      })

      render(<App config={config} fetchImpl={fetchImpl} />)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0)
      })
      expect(directoryCalls).toHaveLength(1)
      expect(directoryCalls[0].searchParams.get('page')).toBe('2')

      const input = screen.getByLabelText('Search by name or city')
      expect(input).toHaveAttribute('maxlength', '80')
      fireEvent.change(input, { target: { value: '  Port' } })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(299)
      })
      expect(directoryCalls).toHaveLength(1)

      fireEvent.change(input, { target: { value: '  Portl' } })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(299)
      })
      expect(directoryCalls).toHaveLength(1)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })
      expect(directoryCalls).toHaveLength(2)
      expect(directoryCalls[1].searchParams.get('q')).toBe('Portl')
      expect(directoryCalls[1].searchParams.get('page')).toBe('1')
      expect(screen.getByText('Portland People Credit Union')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('CUF-09 omits q and loads page 1 when the search is cleared', async () => {
    const user = userEvent.setup()
    setTestUrl('/?q=Harborlight&page=2')
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (url) => {
        const page = Number(url.searchParams.get('page') ?? '1')
        return page === 2
          ? jsonResponse(directoryPayload([rawCreditUnion(9)], { page: 2, total: 10 }))
          : jsonResponse(directoryPayload(rawCreditUnions(9), { total: 10 }))
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByRole('heading', { level: 3, name: rawCreditUnion(9).name })).toBeInTheDocument()
    expect(directoryCalls).toHaveLength(1)
    expect(directoryCalls[0].searchParams.get('q')).toBe('Harborlight')

    await user.click(screen.getByRole('button', { name: 'Clear search' }))

    await waitFor(() => expect(directoryCalls).toHaveLength(2), { timeout: 1500 })
    expect(directoryCalls[1].searchParams.has('q')).toBe(false)
    expect(directoryCalls[1].searchParams.get('page')).toBe('1')
    expect(screen.getByLabelText('Search by name or city')).toHaveValue('')
    expect(await screen.findByText('Showing 1–9 of 10 credit unions')).toBeInTheDocument()
  })

  it('CUF-09 omits q when the search contains only whitespace after an applied search', async () => {
    const user = userEvent.setup()
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: () => jsonResponse(directoryPayload(rawCreditUnions(9))),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    await screen.findByText(rawCreditUnions(9)[0].name)

    const input = screen.getByLabelText('Search by name or city')
    await user.type(input, 'Portland')
    await waitFor(() => expect(directoryCalls).toHaveLength(2), { timeout: 1500 })
    expect(directoryCalls[1].searchParams.get('q')).toBe('Portland')

    fireEvent.change(input, { target: { value: '   ' } })
    await waitFor(() => expect(directoryCalls).toHaveLength(3), { timeout: 1500 })
    expect(directoryCalls[2].searchParams.has('q')).toBe(false)
    expect(directoryCalls[2].searchParams.get('page')).toBe('1')
  })

  it('CUF-10 loads state options with counts from /v1/facets and requests the selected state', async () => {
    const user = userEvent.setup()
    const california = rawCreditUnion(0, {
      name: 'Golden State Community Credit Union',
      hq_city: 'Sacramento',
      hq_state: 'CA',
    })
    const { fetchImpl, directoryCalls, facetsCalls } = createFetchMock({
      facets: () => jsonResponse(facetsPayload()),
      directory: (url) =>
        jsonResponse(
          url.searchParams.get('state') === 'CA'
            ? directoryPayload([california])
            : directoryPayload(SAMPLE_CREDIT_UNIONS),
        ),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    const select = screen.getByLabelText('State')

    await waitFor(() => {
      expect(within(select).getByRole('option', { name: 'California (18)' })).toBeInTheDocument()
    })
    expect(facetsCalls).toHaveLength(1)
    expect(facetsCalls[0].pathname).toBe('/api/v1/facets')
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All states',
      'California (18)',
      'Maine (4)',
    ])

    await user.selectOptions(select, 'CA')

    await waitFor(() => expect(directoryCalls).toHaveLength(2))
    expect(directoryCalls[1].searchParams.get('state')).toBe('CA')
    expect(directoryCalls[1].searchParams.get('page')).toBe('1')
    expect(await screen.findByText(california.name)).toBeInTheDocument()

    await user.selectOptions(select, '')
    await waitFor(() => expect(directoryCalls).toHaveLength(3))
    expect(directoryCalls[2].searchParams.has('state')).toBe(false)
  })

  it('CUF-10 falls back to the static state catalog without counts when facets fail, keeping the directory usable', async () => {
    const { fetchImpl, directoryCalls, facetsCalls } = createFetchMock({
      facets: () => jsonResponse(failureBody, 500),
      directory: () => jsonResponse(directoryPayload(SAMPLE_CREDIT_UNIONS)),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const select = screen.getByLabelText('State')
    expect(await screen.findByText(SAMPLE_CREDIT_UNIONS[0].name)).toBeInTheDocument()
    await waitFor(() => expect(facetsCalls).toHaveLength(1))
    expect(directoryCalls).toHaveLength(1)

    const options = within(select).getAllByRole('option')
    expect(options).toHaveLength(53)
    expect(within(select).getByRole('option', { name: 'California' })).toHaveTextContent(/^California$/)
    expect(within(select).getByRole('option', { name: 'Puerto Rico' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('CUF-11 sends the mapped min_assets/max_assets bounds for every tier and resets page to 1', async () => {
    const user = userEvent.setup()
    setTestUrl('/?page=2')
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (url) => {
        const page = Number(url.searchParams.get('page') ?? '1')
        return jsonResponse(directoryPayload(rawCreditUnions(9), { page, total: 18 }))
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(rawCreditUnions(9)[0].name)).toBeInTheDocument()
    expect(directoryCalls).toHaveLength(1)
    expect(directoryCalls[0].searchParams.get('page')).toBe('2')

    const select = screen.getByLabelText('Asset size')
    const cases: Array<[string, string | null, string | null]> = [
      ['under-100m', null, '99999999'],
      ['100m-500m', '100000000', '499999999'],
      ['500m-1b', '500000000', '999999999'],
      ['over-1b', '1000000000', null],
      ['all', null, null],
    ]

    for (const [index, [value, minAssets, maxAssets]] of cases.entries()) {
      await user.selectOptions(select, value)
      await waitFor(() => expect(directoryCalls).toHaveLength(index + 2))
      const request = directoryCalls[index + 1]
      expect(request.searchParams.get('min_assets')).toBe(minAssets)
      expect(request.searchParams.get('max_assets')).toBe(maxAssets)
      expect(request.searchParams.get('page')).toBe('1')
      expect(request.searchParams.get('sort')).toBe('name')
      expect(request.searchParams.get('per_page')).toBe('9')
    }
  })
})
