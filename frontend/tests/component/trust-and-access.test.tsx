import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  SAMPLE_CREDIT_UNIONS,
  createFetchMock,
  directoryPayload,
  facetsPayload,
  jsonResponse,
  rawCreditUnions,
  setTestUrl,
} from '../helpers'

describe('trust and access', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-20 shows a persistent Demo data banner and renders results fetched from the demo API paths', async () => {
    const { fetchImpl, directoryCalls, facetsCalls } = createFetchMock({
      facets: () => jsonResponse(facetsPayload()),
      directory: () => jsonResponse(directoryPayload(SAMPLE_CREDIT_UNIONS)),
    })

    render(<App config={{ apiBaseUrl: '/api', demoMode: true }} fetchImpl={fetchImpl} />)

    const banner = screen.getByRole('note', { name: 'Demo data notice' })
    expect(banner).toHaveTextContent('Demo data')
    expect(banner).toHaveTextContent('Sample credit unions, not live NCUA records.')

    expect(await screen.findByText(SAMPLE_CREDIT_UNIONS[0].name)).toBeInTheDocument()
    expect(banner).toBeInTheDocument()
    expect(directoryCalls[0].pathname).toBe('/api/v1/credit-unions')
    expect(facetsCalls[0].pathname).toBe('/api/v1/facets')
    expect(screen.queryByText('Sample credit unions, not live NCUA records.', { selector: '.demo-banner__text' })).toHaveClass('demo-banner__text')
  })

  it('CUF-21 with demo disabled calls only the configured API base, renders no demo banner or samples, and shows the error state when unavailable', async () => {
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: async () => {
        throw new TypeError('Failed to fetch')
      },
    })

    render(
      <App
        config={{ apiBaseUrl: 'https://api.example.com/api', demoMode: false }}
        fetchImpl={fetchImpl}
      />,
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't load credit unions")
    expect(directoryCalls).toHaveLength(1)
    expect(directoryCalls[0].href).toBe(
      'https://api.example.com/api/v1/credit-unions?sort=name&page=1&per_page=9',
    )
    expect(screen.queryByRole('note', { name: 'Demo data notice' })).not.toBeInTheDocument()
    expect(screen.queryByText('Demo data')).not.toBeInTheDocument()
    expect(screen.queryByText('Sample credit unions, not live NCUA records.')).not.toBeInTheDocument()
    expect(screen.queryByText('Harborlight Community Credit Union')).not.toBeInTheDocument()
    expect(screen.queryByText('Acorn & Elm Credit Union')).not.toBeInTheDocument()
  })

  it('CUF-22 exposes accessible names, keyboard order, live result status, and keyboard-operable pagination', async () => {
    const user = userEvent.setup()
    const items = rawCreditUnions(9)
    const { fetchImpl, directoryCalls } = createFetchMock({
      facets: () => jsonResponse(facetsPayload()),
      directory: (url) => {
        const page = Number(url.searchParams.get('page') ?? '1')
        return jsonResponse(
          directoryPayload(rawCreditUnions(9, (page - 1) * 9), { page, total: 18 }),
        )
      },
    })

    render(<App config={{ apiBaseUrl: '/api', demoMode: false }} fetchImpl={fetchImpl} />)
    expect(await screen.findByText(items[0].name)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'California (18)' })).toBeInTheDocument()
    })

    const search = screen.getByLabelText('Search by name or city')
    const state = screen.getByLabelText('State')
    const assets = screen.getByLabelText('Asset size')
    expect(search).toBeInTheDocument()
    expect(state).toBeInTheDocument()
    expect(assets).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear all filters' })).toBeDisabled()
    expect(screen.getAllByRole('article')).toHaveLength(9)

    const results = document.getElementById('directory-results')
    expect(results).toHaveAttribute('aria-busy', 'false')
    const summary = screen.getByText('Showing 1–9 of 18 credit unions')
    expect(summary).toHaveAttribute('role', 'status')
    expect(summary).toHaveAttribute('aria-live', 'polite')

    const nav = screen.getByRole('navigation', { name: 'Directory pagination' })
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(within(nav).getByRole('button', { name: 'Next page' })).toBeEnabled()
    expect(within(nav).getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: 'Page 2' })).toBeEnabled()

    search.focus()
    expect(search).toHaveFocus()
    await user.tab()
    expect(state).toHaveFocus()
    await user.tab()
    expect(assets).toHaveFocus()

    const next = within(nav).getByRole('button', { name: 'Next page' })
    next.focus()
    expect(next).toHaveFocus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(directoryCalls).toHaveLength(2))
    expect(directoryCalls[1].searchParams.get('page')).toBe('2')
    expect(await screen.findByText('Showing 10–18 of 18 credit unions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: rawCreditUnions(9, 9)[0].name })).toBeInTheDocument()
  })
})
