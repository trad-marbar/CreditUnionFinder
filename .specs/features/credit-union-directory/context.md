# Credit Union Directory Context

**Gathered:** 2026-12-21
**Spec:** `.specs/features/credit-union-directory/spec.md`
**Status:** Ready for design

---

## Feature Boundary

A read-only, English-language directory of U.S. credit unions. A visitor can search by name or city, filter by state and asset-size tier, read credit union facts on cards, move through numbered pages, clear filters, and always distinguish loading, failure, empty, and success. The frontend consumes the Go developer's actual v1 paginated list endpoint and its facets endpoint for the state options.

---

## Implementation Decisions

### Universe and language

- The data universe is U.S. credit unions reported to the NCUA.
- The interface copy is English.
- Cards show the credit union name, city and state, membership field, total assets, members, member rating with ratings count, and languages served. Website and branch counts are not part of the list endpoint.

### Filters and clearing

- The MVP has three filters: search by credit union name or city, a state select, and an asset-size select.
- The asset-size tiers are `Under $100M`, `$100M–$500M`, `$500M–$1B`, and `$1B+`, plus `All asset sizes`.
- `Clear all filters` is available from the toolbar and from the empty state.

### Results and pagination

- Results are cards in a responsive grid.
- Pagination is numbered and sits below the grid; nine cards fit a page.
- The result summary states the visible range and total.

### Visual direction

- No screenshot or brand identity was supplied. The interface is an original design.
- Direction: warm ivory canvas, deep forest green for structure, citron as the sparing accent, serif display headings, and a legible sans-serif for controls and tabular facts.
- The tone is editorial and trustworthy, closer to a member-owned field guide than a generic banking dashboard.

### Real API integration

- The backend developer supplied the actual v1 API after the first spec approval. List calls use `q`, `state`, `min_assets`, `max_assets`, `sort=name`, `page`, and `per_page=9`; the response envelope is `{ data, meta: { page, per_page, total, total_pages } }`.
- The state select is populated from `GET /api/v1/facets` with counts and falls back to the static state catalog when facets are unavailable.
- The other backend filters and the detail, branches, and health endpoints stay outside the MVP; the user chose to keep search, state, and asset tier. `contracts/openapi.yaml` is the single integration reference.

### Limits that are never acceptable

- A failed request is never presented as an empty directory.
- Sample data is never presented as live NCUA records.
- A visitor is never stranded on a page outside the filtered result range.

### Agent's Discretion

- Page composition, spacing, illustration, typefaces, and exact color tokens.
- Accessible markup patterns and component boundaries.
- Demo fixture content and local tooling used to exercise the HTTP contract.
- Copy that is not fixed by an acceptance criterion.

### Declined / Undiscussed Gray Areas → Assumptions

- Geography options, asset-tier boundaries, page size and column breakpoints, and the labeled demo adapter are recorded in the spec's `Assumptions & Open Questions` table with the user's delegated answers.

---

## Specific References

No visual references were supplied. The product decisions are the answers recorded in the spec's `## Answers`.

---

## Deferred Ideas

- Credit union detail pages, comparison, and reviews.
- Map or distance search.
- Charter-type filter, sorting controls, and custom asset ranges.
- Saved searches, accounts, and alerts.
- Live NCUA ingestion and the Go API implementation (owned by another developer).
