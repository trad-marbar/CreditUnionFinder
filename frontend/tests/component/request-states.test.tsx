import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  SAMPLE_CREDIT_UNIONS,
  abortable,
  createFetchMock,
  deferred,
  directoryPayload,
  facetsPayload,
  jsonResponse,
  rawCreditUnions,
  setTestUrl,
  type Deferred,
} from '../helpers'

const config = { apiBaseUrl: '/api', demoMode: false }
const failureBody = { error: { code: 'INTERNAL_ERROR', message: 'down', details: {} } }

describe('honest request states', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-04 shows an announced loading state with decorative skeletons while the request is pending', async () => {
    const pendingResponse = deferred<Response>()
    const items = rawCreditUnions(9)
    const { fetchImpl } = createFetchMock({
      directory: (_url, init) => abortable(pendingResponse.promise, init?.signal),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Loading credit unions…')
    const results = document.getElementById('directory-results')
    expect(results).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()

    const skeletons = document.querySelector('.skeleton-grid')
    expect(skeletons).toHaveAttribute('aria-hidden', 'true')
    expect(skeletons?.children).toHaveLength(9)

    await act(async () => {
      pendingResponse.resolve(jsonResponse(directoryPayload(items, { total: 54 })))
    })

    expect(
      await screen.findByRole('heading', { level: 3, name: items[0].name }),
    ).toBeInTheDocument()
    expect(results).toHaveAttribute('aria-busy', 'false')
    expect(screen.queryByText('Loading credit unions…')).not.toBeInTheDocument()
  })

  it('CUF-05 shows the alert instead of the empty state for a non-2xx response', async () => {
    const { fetchImpl } = createFetchMock({
      directory: () => jsonResponse(failureBody, 500),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: "We couldn't load credit unions" })).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('CUF-05 shows the alert for a network rejection', async () => {
    const { fetchImpl } = createFetchMock({
      directory: async () => {
        throw new TypeError('Failed to fetch')
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("We couldn't load credit unions")).toBeInTheDocument()
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
  })

  it('CUF-05 shows the alert for a 10-second timeout', async () => {
    const { fetchImpl } = createFetchMock({
      directory: (_url, init) =>
        abortable(new Promise<Response>(() => undefined), init?.signal),
    })

    render(<App config={config} fetchImpl={fetchImpl} timeoutMs={25} />)

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: "We couldn't load credit unions" })).toBeInTheDocument()
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
  })

  it('CUF-05 shows the alert for a 200 whose schema or page contents are inconsistent', async () => {
    const { fetchImpl } = createFetchMock({
      directory: () =>
        jsonResponse({ data: [], meta: { page: 1, per_page: 9, total: 54, total_pages: 6 } }),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: "We couldn't load credit unions" })).toBeInTheDocument()
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
  })

  it('CUF-05 replaces previous results with the alert, never empty, when a filtered request fails', async () => {
    const user = userEvent.setup()
    const { fetchImpl, directoryCalls } = createFetchMock({
      facets: () => jsonResponse(facetsPayload()),
      directory: (_url, _init, call = 1) =>
        call === 1
          ? jsonResponse(directoryPayload(SAMPLE_CREDIT_UNIONS))
          : jsonResponse(failureBody, 503),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(SAMPLE_CREDIT_UNIONS[0].name)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('State'), 'CA')

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load credit unions")
    expect(screen.queryByText('No credit unions found')).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(directoryCalls[1].searchParams.get('state')).toBe('CA')
  })

  it('CUF-06 retries the current query, shows loading again, and renders recovered results', async () => {
    const user = userEvent.setup()
    const recovered = rawCreditUnions(3)
    let secondResponse: Deferred<Response> | null = null
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: (_url, init, call = 1) => {
        if (call === 1) return jsonResponse(failureBody, 503)
        secondResponse = deferred<Response>()
        return abortable(secondResponse.promise, init?.signal)
      },
    })

    render(<App config={config} fetchImpl={fetchImpl} />)
    const alert = await screen.findByRole('alert')
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(screen.getByRole('status')).toHaveTextContent('Loading credit unions…')
    expect(directoryCalls).toHaveLength(2)
    expect(directoryCalls[1].search).toBe(directoryCalls[0].search)
    expect(secondResponse).not.toBeNull()

    await act(async () => {
      secondResponse?.resolve(jsonResponse(directoryPayload(recovered)))
    })

    expect(
      await screen.findByRole('heading', { level: 3, name: recovered[0].name }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('CUF-07 renders the empty state with its live region, guidance and clear action, without cards or pagination', async () => {
    const { fetchImpl } = createFetchMock({
      directory: () => jsonResponse(directoryPayload([], { total: 0 })),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    await screen.findByText('No credit unions found')
    const status = await waitFor(() => {
      const region = document.querySelector('.empty-state')
      expect(region).toHaveAttribute('role', 'status')
      return region as HTMLElement
    })
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(within(status).getByText('0 credit unions found.')).toBeInTheDocument()
    expect(within(status).getByRole('heading', { name: 'No credit unions found' })).toBeInTheDocument()
    expect(
      within(status).getByText(
        "We couldn't find any credit unions matching your filters. Try a different search, state, or asset size.",
      ),
    ).toBeInTheDocument()
    expect(within(status).getByRole('button', { name: 'Clear all filters' })).toBeInTheDocument()

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Directory pagination' })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Showing .* of .* credit union/)).not.toBeInTheDocument()
  })
})
