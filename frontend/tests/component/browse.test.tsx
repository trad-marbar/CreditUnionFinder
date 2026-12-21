import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  SAMPLE_CREDIT_UNIONS,
  createFetchMock,
  directoryPayload,
  jsonResponse,
  rawCreditUnions,
  setTestUrl,
} from '../helpers'

const config = { apiBaseUrl: '/api', demoMode: false }

describe('browse the first page', () => {
  beforeEach(() => {
    setTestUrl('/')
  })

  it('CUF-01 requests the first page and renders one card per item in response order', async () => {
    const items = rawCreditUnions(9)
    const { fetchImpl, directoryCalls } = createFetchMock({
      directory: () => jsonResponse(directoryPayload(items, { total: 54 })),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    expect(
      await screen.findByRole('heading', { level: 3, name: items[0].name }),
    ).toBeInTheDocument()

    const headings = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent)
    expect(headings).toEqual(items.map((item) => item.name))
    expect(screen.getAllByRole('article')).toHaveLength(9)

    expect(directoryCalls).toHaveLength(1)
    const request = directoryCalls[0]
    expect(request.pathname).toBe('/api/v1/credit-unions')
    expect(Array.from(request.searchParams.entries())).toEqual([
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
  })

  it('CUF-02 renders the summary facts, membership field, rating, and language names', async () => {
    const { fetchImpl } = createFetchMock({
      directory: () => jsonResponse(directoryPayload(SAMPLE_CREDIT_UNIONS)),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    const articles = await screen.findAllByRole('article')
    expect(articles).toHaveLength(3)

    const first = within(articles[0])
    expect(first.getByRole('heading', { level: 3 }).textContent).toBe(
      'Harborlight Community Credit Union',
    )
    expect(first.getByText('Portland, ME')).toBeInTheDocument()
    expect(first.getByText('Community membership')).toBeInTheDocument()
    for (const label of ['Total assets', 'Members', 'Member rating']) {
      expect(first.getByText(label)).toBeInTheDocument()
    }
    expect(first.getByText('$1.4B')).toBeInTheDocument()
    expect(first.getByText('86.4K')).toBeInTheDocument()
    expect(first.getByText('4.6')).toHaveAttribute('aria-hidden', 'true')
    expect(first.getByText('128 ratings')).toBeInTheDocument()
    expect(first.getByText('Rated 4.6 out of 5 from 128 ratings')).toHaveClass('sr-only')
    expect(first.getByText('Spanish · Vietnamese')).toBeInTheDocument()
    expect(first.queryByRole('link')).not.toBeInTheDocument()

    const second = within(articles[1])
    expect(second.getByText('Asheville, NC')).toBeInTheDocument()
    expect(second.getByText('$84.5M')).toBeInTheDocument()
    expect(second.getByText('9.3K')).toBeInTheDocument()
    expect(second.getByText('4.3')).toBeInTheDocument()
    expect(second.getByText('42 ratings')).toBeInTheDocument()
    expect(second.getByText('Languages not listed')).toBeInTheDocument()

    const third = within(articles[2])
    expect(third.getByText('Employer membership')).toBeInTheDocument()
    expect(third.getByText('4.1')).toBeInTheDocument()
    expect(third.getByText('64 ratings')).toBeInTheDocument()
    expect(third.getByText('Spanish · Portuguese')).toBeInTheDocument()
  })

  it('CUF-03 shows the result range and total from meta', async () => {
    const items = rawCreditUnions(9)
    const { fetchImpl } = createFetchMock({
      directory: () => jsonResponse(directoryPayload(items, { total: 54 })),
    })

    render(<App config={config} fetchImpl={fetchImpl} />)

    expect(await screen.findByText('Showing 1–9 of 54 credit unions')).toBeInTheDocument()
    expect(screen.getByText('Showing 1–9 of 54 credit unions')).toHaveAttribute('role', 'status')
  })
})
