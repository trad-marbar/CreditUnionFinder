# Credit Union Directory Design

**Spec**: `.specs/features/credit-union-directory/spec.md`
**Context**: `.specs/features/credit-union-directory/context.md`
**Status**: Approved
**Reviewed**: review.md
**Contract revision**: The API names, envelope, and `/facets` source were aligned on 2026-12-21 to the Go developer's actual v1 API supplied by the user (spec Answers Q6–Q8). The independent review preceded that message; its four findings remain fixed below.

---

## Architecture Overview

The product is a single-page React + TypeScript application built by Vite. The browser owns presentation, URL state, request lifecycle, and view-state selection. Filtering, sorting, counting, and pagination are rules owned by the Go API. The frontend makes two kinds of HTTP reads:

- `GET {apiBaseUrl}/v1/credit-unions` for the directory page, with the MVP filters mapped to `q`, `state`, `min_assets`, `max_assets`, fixed `sort=name`, `page`, and `per_page=9`.
- `GET {apiBaseUrl}/v1/facets` for the available state options and their counts. Facets are an enhancement for the state select: the directory still works from the static U.S. state catalog if facets fail or return no usable states.

The Go detail, branches, and health endpoints are outside this MVP and are not called. The API surface is defined in `contracts/openapi.yaml` (with the Go code in `backend/`); this design consumes only the list and facets endpoints.

For local development before the Go service is connected, a Vite middleware plugin serves the two consumed paths from a fictional sample dataset in the real envelope. It is active only when demo mode is explicitly enabled outside Vite's production mode, and the UI then shows a persistent `Demo data` banner. The fixture lives under `mock/`, outside `src/`, is served over HTTP, and is not bundled into the browser. A production build contains no sample records and calls the configured API base URL.

### Approaches considered

| Option | Trade-off | Decision |
| --- | --- | --- |
| A. Server-side filtering and pagination through one typed client, with a Vite middleware demo adapter | Matches the Go backend that actually exists; scales to the full NCUA dataset; exercises the real HTTP paths locally | Chosen |
| B. Download the whole dataset once and filter, sort, and paginate in the browser | Avoids backend work but duplicates rules the Go API owns, sends a large payload to every visitor, and ignores the supplied API | Rejected |
| C. Run a separate mock server process or a service-worker mock | More moving parts and process management for the same HTTP contract; a service worker adds cache and scope failure modes | Rejected |

### Request flow

```mermaid
flowchart LR
    UI[FilterBar and Pagination] -->|patch filters or page| Q["useDirectory: DirectoryState"]
    Q -->|replaceState| URL[(Browser URL)]
    URL -->|parse and normalize on boot| Q
    Q -->|"search changed: wait 300 ms; otherwise 0 ms"| RQ[requestState]
    RQ -->|AbortController + GET| API[fetchDirectory]
    API -->|"200 + valid envelope and item schema"| OK{"meta.page > meta.total_pages<br/>and meta.total_pages > 0?"}
    OK -->|yes: set page 1 and keep filters| Q
    OK -->|no| DATA[status success + normalized DirectoryResponse]
    API -->|"non-2xx, network, timeout, invalid schema"| ERR[status error]
    DATA --> VIEW[ResultsSection selects one view state]
    ERR --> VIEW
    LOAD[status loading while list request is in flight] --> VIEW
    VIEW -->|"loading > error > empty > results"| DOM[Rendered directory]

    FAC["useFacets on boot: GET /v1/facets"] -->|usable states| OPTS[State options with counts]
    FAC -->|"failure, timeout, unusable payload"| FALLBACK[Static state catalog without counts]
    OPTS --> UI
    FALLBACK --> UI

    subgraph demoOnly [Demo mode only: Vite middleware]
        MOCK["Fictional fixture + list and facets handlers"]
    end
    API -.->|same HTTP URL when demo mode is on| MOCK
    FAC -.->|same HTTP URL when demo mode is on| MOCK
```

### View-state precedence

`ResultsSection` renders exactly one of four views, checked in this order:

1. `status === 'loading'` → loading skeletons and the `Loading credit unions…` status.
2. `status === 'error'` → error alert and `Try again`.
3. `status === 'success' && data.meta.total === 0` → empty state with its own live region.
4. `status === 'success'` with at least one result → summary, card grid, and pagination if `meta.total_pages > 1`.

There is no fifth "empty because failed" path. On every new request the hook clears `data` and `error`, then sets `loading`. Only a validated successful payload with `meta.total === 0` can reach the empty view. A validated in-range page with zero items is impossible: the schema guard rejects it before it can become `success`.

The facets request is independent and has no error view of its own. While it is pending the select already shows the static fallback options; a usable response replaces them with the available states and counts.

---

## Code Reuse Analysis

This is a greenfield repository with no existing code. Reuse is planned inside the feature:

| Shared piece | Location | Used by |
| --- | --- | --- |
| Normalized directory types and response parser | `src/api/directory.ts` | Browser client, tests |
| Facets parser and fallback catalog | `src/api/facets.ts`, `src/domain/catalog.ts` | State select, tests |
| Filter catalog, bounds, geography, defaults | `src/domain/catalog.ts` | Filter controls, URL state, API URL builder, tests |
| Formatting helpers | `src/domain/formatters.ts` | Cards, result summary, tests |
| Page-number window | `src/domain/pagination.ts` | Pagination controls, tests |
| Design tokens and primitives | `src/styles.css` | Every component; no second styling system |

No state library, router, component kit, or icon package is added. The page has one route, one directory state owner, a small facets loader, and inline SVG icons.

---

## Components and Modules

### Configuration — `src/config.ts`

- **Purpose**: Turn build-time Vite environment values into a normalized runtime config.
- **Interface**: `readConfig(env: ImportMetaEnv): AppConfig` returns `{ apiBaseUrl, demoMode }`.
- `apiBaseUrl`: `VITE_API_BASE_URL` trimmed with trailing slashes removed; blank or absent falls back to `/api`.
- `demoMode`: `env.VITE_DEMO_MODE === 'true' && env.MODE !== 'production'`. The second guard makes a production build ignore an accidental demo flag.
- `App` accepts optional `config`, `fetchImpl`, `debounceMs`, and `timeoutMs` props so tests can exercise modes and timing without mutating `import.meta.env`.

### Domain catalog — `src/domain/catalog.ts`

- **Purpose**: Hold the single source for filter values, limits, labels, and API bounds.
- **Exports**:
  - `PAGE_SIZE = 9`, `SEARCH_MAX_LENGTH = 80`, `MAX_PAGE = 10000`, `REQUEST_TIMEOUT_MS = 10000`, `SEARCH_DEBOUNCE_MS = 300`.
  - `US_STATES: ReadonlyArray<{ code: string; name: string }>` with the 50 states, `DC`, and `PR`, sorted by name.
  - `ASSET_TIERS: ReadonlyArray<{ value: AssetTier; label: string; minAssets?: number; maxAssets?: number }>` using the API names `min_assets` and `max_assets` in the URL builder.
  - `DEFAULT_STATE: DirectoryState = { search: '', state: '', assets: 'all', page: 1 }`.
  - `stateName(code: string): string | undefined`.

### URL state — `src/domain/url-state.ts`

- **Purpose**: Parse, validate, and serialize shareable directory state.
- **Interfaces**:
  - `parseDirectoryState(search: string): DirectoryState` reads URL parameters `q`, `state`, `assets`, `page`.
  - `serializeDirectoryState(state: DirectoryState): string` returns the canonical query string without a leading `?`.
- **Rules**:
  - `q` is trimmed. A blank value, a value over 80 characters, or an absent value becomes `''`.
  - `state` must be a known code from `US_STATES`; anything else becomes `''`.
  - `assets` must be a known tier value or `all`; anything else becomes `all`.
  - `page` must match `/^[1-9]\d{0,4}$/` after trimming and be at most `10000`; anything else becomes `1`.
  - Serialization emits, in order and only when non-default: trimmed `q` capped at 80 Unicode code points, `state`, `assets`, `page`. URLSearchParams handles encoding. Defaults are omitted. URL names stay stable (`q`, `state`, `assets`, `page`) even where the API name differs (`min_assets`, `max_assets`, `per_page`).

### Directory API client — `src/api/directory.ts`

- **Purpose**: Build the list request, enforce timeout and the real envelope/item schema, and return normalized data.
- **Types**:
  - `CreditUnion` (normalized, camelCase): `{ id, name, city, state, totalAssets, members, avgRating, ratingsCount, membershipField, languages }`.
  - `DirectoryMeta`: `{ page, per_page, total, total_pages }` (the backend's names).
  - `DirectoryResponse`: `{ data: CreditUnion[]; meta: DirectoryMeta }`.
  - `DirectoryRequestError` with `kind: 'http' | 'network' | 'timeout' | 'invalid-response'` and optional `status`.
- **Interfaces**:
  - `buildDirectoryUrl(apiBaseUrl: string, state: DirectoryState): string` targets `{apiBaseUrl}/v1/credit-unions` and appends, in order: trimmed non-empty search capped at 80 Unicode code points as `q`, `state`, `min_assets` and/or `max_assets` for the selected tier, `sort=name`, `page`, and always `per_page=9`. Only the bounds present on the tier are appended.
  - `parseDirectoryResponse(value: unknown, expected: { page: number; perPage: number }): DirectoryResponse | null` validates and normalizes.
  - `fetchDirectory(state, options): Promise<DirectoryResponse>` accepts `{ apiBaseUrl, signal, fetchImpl?, timeoutMs? }`; `timeoutMs` defaults to `REQUEST_TIMEOUT_MS`.
- **Request**: `GET` with `Accept: application/json`. An internal `AbortController` is linked to the caller's signal and a 10-second timer. The timer is cleared in `finally`, and the external-signal listener is removed. Caller abort propagates as an abort (not an error state); timer expiry becomes `DirectoryRequestError('timeout')`.
- **Envelope guard**: Requires an object with a `data` array and a `meta` object. `meta.page` and `meta.per_page` must be integers `>= 1` and must echo `expected.page` and `expected.perPage`. `meta.total` and `meta.total_pages` must be integers `>= 0`, with `total_pages === (total === 0 ? 0 : Math.ceil(total / per_page))`. `data.length` must equal `0` when `total === 0` or `page > total_pages`, otherwise `min(per_page, total - (page - 1) * per_page)`. Any mismatch rejects the whole response, including a `200` with an empty `data` array on an in-range page whose `total > 0`.
- **Item guard and normalization**: Each raw item is an object matching `CreditUnionSummary` in `contracts/openapi.yaml`: a positive safe integer `id`; non-empty strings `name`, `hq_city`, and `membership_field`; `hq_state` matching `/^[A-Z]{2}$/`; non-negative safe integers `total_assets`, `members_count`, and `ratings_count`; a finite `avg_rating` from 0 to 5; and a `languages` array of strings. The parser returns `{ id: String(id), name, city: hq_city, state: hq_state, totalAssets, members, avgRating, ratingsCount, membershipField, languages }`; unknown extra fields such as `charter_code`, `location`, and `distance_km` are ignored. Any missing or mistyped field rejects the response.
- **Failure mapping**: Non-2xx becomes `http` with the status (body ignored); `fetch` rejection becomes `network` unless the timer fired or the caller aborted; unreadable JSON or a failed envelope/item guard becomes `invalid-response`. No backend error text is rendered.

### Facets client and hook — `src/api/facets.ts`, `src/hooks/useFacets.ts`

- **Purpose**: Supply state filter options with counts from the real `/v1/facets` endpoint, with a static fallback.
- **Types**: `StateOption = { code: string; name: string; count?: number }`.
- **Parser**: `parseStateFacets(value: unknown): StateOption[] | null` reads a `states` collection either at the top level or under `data`. For an array, each entry may be a known state code string or an object with `value` or `code`, optional `label` or `name` (filled from `US_STATES` when absent), and optional non-negative integer `count`. An object map of known code to non-negative integer count is also accepted. Unknown codes and unusable entries are ignored; duplicates collapse; results sort by state name. An empty or unusable result returns `null`.
- **Fetch**: `fetchStateFacets(apiBaseUrl, { fetchImpl, signal, timeoutMs })` calls `GET {apiBaseUrl}/v1/facets` with `Accept: application/json` and the same 10-second timeout/abort discipline. Non-2xx, malformed JSON, unusable payload, network failure, or timeout resolves to `null` from the hook's perspective rather than throwing into render.
- **Hook**: `useFacets({ apiBaseUrl, fetchImpl?, timeoutMs? })` starts with the full `US_STATES` catalog mapped to options without counts and fetches once on mount. A non-empty parsed result replaces the options. Failure, abort, or `null` keeps the static list. Cleanup aborts the request; an aborted settlement is ignored. The directory request never waits for facets.

### Request lifecycle — `src/hooks/useDirectory.ts`

- **Purpose**: Own directory state and guarantee the newest query wins.
- **Interface**: `useDirectory({ apiBaseUrl, fetchImpl?, debounceMs?, timeoutMs? })` returns `{ state, status, data, error, updateFilters, clearFilters, setPage, retry }`.
- **Initialization**: `state` starts as `parseDirectoryState(window.location.search)`. `requestState` starts equal to it, so the first list request does not wait for debounce.
- **Mutations**:
  - `updateFilters(patch)` replaces only the supplied filter fields and sets `page: 1` in the same update. A supplied `search` is truncated to 80 Unicode code points before entering state, so typed input and programmatic updates share the URL parser's bound.
  - `clearFilters()` returns to `DEFAULT_STATE`.
  - `setPage(page)` changes only `page`; the handler ignores values outside `1..data.meta.total_pages`.
  - `retry()` increments an attempt counter, re-running the fetch effect with the same `requestState`.
- **URL sync**: An effect on `state` calls `history.replaceState(null, '', pathname + canonicalQuery + hash)` using `serializeDirectoryState`. Invalid initial values are normalized in the address bar without adding history entries.
- **Debounce and abort**: `lastSentRef` starts as the initial loaded state's trimmed search. A state-change effect first aborts any in-flight controller through a ref, then compares `state.search.trim()` with `lastSentRef.current`. When they are equal (a state, asset, page, or clear-all change with no pending search change), it sets `requestState` to the complete latest `state` immediately. When they differ, it starts one `debounceMs` (300 ms) timer and clears any earlier timer from the previous state change; typing again restarts the full 300 ms from the latest keystroke. Only the timer callback updates `lastSentRef.current` to the normalized search and commits the complete latest `state` as `requestState`, so a filter or page change made while a search is pending waits for that timer and is sent together with the latest search. On mount `lastSentRef` equals the normalized initial search and `requestState === state`, so the initial request runs immediately. Retry and out-of-range recovery do not change `lastSentRef`; a retry reruns the fetch effect, and recovery sets page 1, which follows the unchanged-search immediate path.
- **Fetch effect**: Runs on `requestState`, `attempt`, and stable client options. It creates an `AbortController`, stores it in `abortRef`, sets `status: 'loading'`, `data: null`, `error: null`, and calls `fetchDirectory` with `perPage: PAGE_SIZE`. Cleanup aborts the controller. A settled promise or rejection whose signal is aborted is ignored, so a superseded request can never set data or error. A rejection while the controller is active sets `status: 'error'` and `error`.
- **Out-of-range recovery**: After a valid success, if `meta.total_pages > 0 && meta.page > meta.total_pages`, the hook sets `page: 1` on the current state while preserving filters, does not publish the out-of-range payload as data, and leaves `status: 'loading'` until the replacement request settles. The state change runs URL sync and the unchanged-search request path again. A valid empty response has `meta.total === 0` and `meta.total_pages === 0` and goes straight to success/empty.

### App composition — `src/App.tsx`, `src/main.tsx`

- `App({ config?, fetchImpl?, debounceMs?, timeoutMs? })` reads config once, calls `useDirectory` and `useFacets`, and composes: `DemoBanner?` → skip link → `SiteHeader` → `main` (`Hero`, `FilterBar`, `ResultsSection`) → `SiteFooter`.
- `main.tsx` imports bundled font CSS and `styles.css`, reads `readConfig(import.meta.env)`, and renders `<App config={config} />` into `#root`.

### Presentational components — `src/components/`

| Component | Responsibility and interface |
| --- | --- |
| `DemoBanner` | Renders only when `config.demoMode`. Sticky notice with `Demo data` tag and `Sample credit unions, not live NCUA records.` |
| `SiteHeader` | Brand mark/wordmark and a small `U.S. directory` label. No dead navigation links. |
| `Hero` | Editorial headline, supporting copy, and a decorative member-owned seal marked `aria-hidden="true"`. |
| `FilterBar` | Props: `filters`, `stateOptions`, `onChange(patch)`, `onClear`, `busy`. Native labeled search input with `maxLength={SEARCH_MAX_LENGTH}` (80), state select, asset select, and `Clear all filters` button. State options display `Name (count)` when a count exists; if the currently selected code is absent from options it is appended with its catalog name so the select keeps a valid value. The search clear button appears only with text and calls `onChange({ search: '' })`. Renders a `<form role="search">` that prevents default submit. Controls remain enabled while loading. |
| `ResultsSection` | Props: `status`, `data`, `error`, `onRetry`, `onClear`, `onPageChange`, `hasActiveFilters`, and `filters` for the empty-state recap. Renders the section heading, live summary/status, and the one view selected by precedence. |
| `CreditUnionCard` | Props: `creditUnion: CreditUnion`, `ordinal`. Renders `<article>` with `<h3>` name, `City, ST`, the membership field, a description list for Total assets / Members / Member rating (with ratings count), and the languages served or `Languages not listed`. Never uses `dangerouslySetInnerHTML`. |
| `Pagination` | Props: `page`, `totalPages`, `onPageChange`. Uses `getPageItems`; previous/next buttons disabled at bounds; page buttons have `aria-label="Page N"`, and the current one has `aria-current="page"` and is disabled. |
| `LoadingState` | Nine decorative skeleton cards plus `role="status"` text `Loading credit unions…`. |
| `EmptyState` | Props: `onClear`, `filters`. Root `<div role="status" aria-live="polite" aria-atomic="true">`; contains a visually hidden `<p>` with `0 credit unions found.`, an `aria-hidden` illustration, `<h3>` `No credit unions found`, fixed guidance copy, and primary `Clear all filters` button. Mounted only in the empty view so the count and guidance are announced together. |
| `ErrorState` | Props: `onRetry`. `<div role="alert">` with `<h3>` `We couldn't load credit unions`, generic recovery copy, `Try again` button. |
| `icons.tsx` | Small inline SVG icons with `aria-hidden="true"` and `focusable="false"`. |

### Formatting and pagination rules

- `formatCompactUsd(value)` uses `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })`.
- `formatCompactCount(value)` uses `Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })` for members.
- `formatInteger(value)` uses `Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })` for summary totals.
- `formatRating(value)` shows one decimal place, `formatRatingsCount(value)` returns `N rating(s)`, and `formatLanguages(codes)` turns ISO 639-1 codes into English language names joined by a middle dot.
- `formatResultSummary(meta)` computes `X = (meta.page - 1) * meta.per_page + 1`, `Y = Math.min(meta.page * meta.per_page, meta.total)` and returns `Showing X–Y of T credit union(s)` with an en dash and singular noun only when `meta.total === 1`.
- `getPageItems(current, totalPages)` returns `[]` for zero pages, every page for `totalPages <= 7`, `[1,2,3,4,5,'ellipsis',totalPages]` when `current <= 4`, `[1,'ellipsis',totalPages-4,...,totalPages]` when `current >= totalPages - 3`, and `[1,'ellipsis',current-1,current,current+1,'ellipsis',totalPages]` otherwise. Components never render duplicate numbers; `'ellipsis'` renders as a non-interactive `<span aria-hidden="true">…</span>`.

### Styling and accessibility — `src/styles.css`

- One stylesheet with custom properties: canvas `#F4EFE3`, surface `#FFFCF5`, forest `#123B2D`, deeper forest `#0C2A20`, citron `#DDF06A`, ink `#153629`, muted text `#526258`, warm subtle borders, and a clay error accent. Text/background pairs target WCAG AA; citron is used behind dark forest text, not as small text on ivory.
- Bundled variable fonts through `@fontsource-variable/fraunces` (display serif, normal and italic) and `@fontsource-variable/dm-sans` (interface sans). No runtime font CDN request.
- Layout: centered `.shell` with `width: min(100% - 40px, 1240px)` and tighter gutters at small widths. Hero uses two columns from 960 px upward and hides only the decorative seal below that. Filter fields use a four-column desktop grid, two columns on tablet, and one column below 640 px. The results grid uses `repeat(3, minmax(0, 1fr))` at 1024 px and above, `repeat(2, minmax(0, 1fr))` from 640 px to 1023 px, and one column below 640 px. Cards, controls, and long names use `min-width: 0` and `overflow-wrap: anywhere`.
- Focus: `:focus-visible` uses a 3 px citron ring plus a dark offset outline on light surfaces, and a light ring on forest surfaces. Inputs, selects, buttons, and links are native focusable elements in DOM order.
- Motion: card hover lift and skeleton shimmer are disabled under `prefers-reduced-motion: reduce`. Hover is never the only affordance.
- Live regions: loading text is `role="status"`; the result summary is `role="status" aria-live="polite" aria-atomic="true"`; the empty view is `role="status" aria-live="polite" aria-atomic="true"` and announces `0 credit unions found.` before its heading and guidance; error is `role="alert"`. The results container has `aria-busy` while loading. Decorative SVGs and skeletons are hidden from assistive technology.
- Pagination labels are visible at full width; below 560 px the Previous/Next words are visually hidden but remain in the accessible name. Numbered buttons stay visible and compact.

### Demo adapter — `mock/`

- `mock/credit-unions.ts`: fictional raw list items with stable ids, varied cities and states, all four asset tiers, some entries with no languages, and enough entries for multiple pages. Fields use the real `CreditUnionSummary` names (`hq_city`, `hq_state`, `total_assets`, `members_count`, `avg_rating`, `ratings_count`, `membership_field`, `languages`). Names are invented; none claim to be real NCUA records.
- `mock/directory-handler.ts`:
  - `handleDirectoryRequest(url: URL): { status: number; body: unknown }` accepts only the consumed subset `q`, `state`, `min_assets`, `max_assets`, `sort=name`, `page`, `per_page`; rejects unknown, duplicate, or invalid values with `400` and `{ error: { code, message, details } }`. It filters the full fixture (`q` case-insensitive trimmed substring over name or city, exact state, inclusive `min_assets` and inclusive `max_assets`, like the Go service), sorts by name case-insensitively then id, slices the page, and returns `{ data, meta: { page, per_page, total, total_pages } }`. Empty matches and pages beyond the end return `200` with the actual totals and echoed page. No writes.
  - `handleFacetsRequest(url: URL): { status: number; body: unknown }` returns `{ data: { states: [{ value, label, count }], languages: [], product_categories: [], membership_fields: [] } }`, with state counts computed from the fixture and sorted by state name.
- `mock/vite-plugin.ts`: `directoryDemoPlugin(apiBaseUrl, delayMs = 350): Plugin`. Uses Connect middleware in `configureServer` and `configurePreviewServer`, handles only `GET {apiBaseUrl}/v1/credit-unions` and `GET {apiBaseUrl}/v1/facets`, calls `next()` for other paths, returns `405` for other methods on those two paths, adds a short delay so loading states are visible, and clears timers when the response closes.
- `vite.config.ts`: reads env with `loadEnv(mode, process.cwd(), '')`. Registers the demo plugin only when `env.VITE_DEMO_MODE === 'true' && mode !== 'production'`. Adds the React plugin and optional dev proxy: when `VITE_API_PROXY_TARGET` is set and demo mode is off, `/api` is forwarded to that target for local Go development. Configures Vitest with `jsdom` and a setup file.
- `.env.development` and `.env.demo`: `VITE_API_BASE_URL=/api`, `VITE_DEMO_MODE=true`. `.env.production`: `VITE_DEMO_MODE=false`, `VITE_API_BASE_URL=/api`. `npm run dev` and `npm run build:demo && npm run preview:demo` are demo paths; `npm run build` is production.

---

## Data Models

```ts
type AssetTier = 'all' | 'under-100m' | '100m-500m' | '500m-1b' | 'over-1b'

interface DirectoryFilters {
  search: string       // raw input; trimmed and capped for requests and URLs
  state: string        // '' for all, otherwise a known two-letter code
  assets: AssetTier
}

interface DirectoryState extends DirectoryFilters {
  page: number         // 1..10000 from URL input; valid page of the current result set when rendered
}

// Normalized browser model. Raw API items use the snake_case names from contracts/openapi.yaml.
interface CreditUnion {
  id: string             // integer id from the API, as a string
  name: string
  city: string           // hq_city
  state: string          // hq_state
  totalAssets: number    // total_assets, whole USD
  members: number        // members_count
  avgRating: number      // avg_rating, 0..5
  ratingsCount: number   // ratings_count
  membershipField: string
  languages: string[]    // ISO 639-1 codes
}

interface DirectoryMeta {
  page: number
  per_page: number
  total: number
  total_pages: number
}

interface DirectoryResponse {
  data: CreditUnion[]
  meta: DirectoryMeta
}

interface StateOption {
  code: string
  name: string
  count?: number
}

type DirectoryStatus = 'loading' | 'success' | 'error'

interface AppConfig {
  apiBaseUrl: string
  demoMode: boolean
}
```

The authoritative API surface, item fields, facets shape, and errors live in `contracts/openapi.yaml` (with the Go code in `backend/`).

---

## Error Handling

- All active list-request failures share one UI path: `DirectoryRequestError` or an unknown rejection sets `status: 'error'`. The interface does not expose raw server messages or details.
- Only an aborted request whose controller was aborted is ignored. Timeout aborts the internal controller while the hook's controller remains active, so the timeout surfaces as an error and `Try again` can recover.
- `Try again` repeats the same directory state; no stale error is kept while the retry is in flight. If the retry fails, the error view returns.
- State and asset changes set page 1 immediately in the state update; the URL serializer and request builder read that same state. A stale or bookmarked page beyond the result range is handled by the recovery rule in `useDirectory`.
- A filtered empty set is success with `meta.total === 0`; only that path renders the empty view. An inconsistent success, such as zero items on an in-range page with `total > 0`, is rejected by the parser as `invalid-response` and shows the error view.
- Facets failures are non-fatal: they keep the static state list and never replace the directory with an error or empty state.

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | `useDirectory` maps every active list failure (non-2xx, network, 10-second timeout, invalid JSON, invalid envelope/item schema) to `status: 'error'`. `ResultsSection` checks loading and error before empty, and only the success path with `meta.total === 0` renders `EmptyState`. The empty title is absent from `ErrorState`. Covered by CUF-05 and the view-state precedence rule. |
| N2 | `readConfig` enables demo mode only when `VITE_DEMO_MODE === 'true'` and `MODE !== 'production'`; `vite.config.ts` mounts the mock only under the same non-production condition; the fixture is server-side in `mock/`, not imported by `src/`, and served only on the demo middleware paths; `DemoBanner` renders unconditionally whenever `config.demoMode` is true. Covered by CUF-20 and CUF-21. |
| N3 | Every filter mutation (`updateFilters`, `clearFilters`) writes `page: 1` in the same state update. Pagination renders only `1..meta.total_pages`; `setPage` ignores out-of-range values. An out-of-range successful echo is withheld from the results view and corrected to page 1 with filters intact. Covered by CUF-12 and CUF-19. |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Backend field names change after this release | `contracts/openapi.yaml`, `src/api/directory.ts` | A renamed or retyped field surfaces as the error state | The strict parser is tested against the OpenAPI field names, and all 80 seeded records were checked against it on 2026-12-21; any contract change must update the parser and its tests together. |
| `/facets` returns states with an empty `label` | `src/api/facets.ts` | Without a fallback the select would show bare codes | The parser fills names from `US_STATES` when `label` is empty; if facets fail, the static state list keeps the filter usable. |
| Asset tier boundaries | `src/domain/catalog.ts` | Boundary credit unions could appear in two tiers | Go applies `max_assets` as inclusive (`<=`), so each tier sends `max_assets` one dollar below the next tier's `min_assets`. |
| Stale or late responses overwriting newer results | `src/hooks/useDirectory.ts` | Wrong credit unions under the current filters | Abort on state change and on effect cleanup, ignore aborted settlements, test with deferred promises resolving out of order (CUF-13). |
| Demo fixture accidentally reaching production | `vite.config.ts`, `src/config.ts` | Sample institutions presented as real data | Fixture is outside the browser import graph and served only by gated middleware; production guard in `readConfig`; `.env.production` sets the flag off; CUF-21 tests and a production-preview e2e check. |
| CORS or proxy misconfiguration on deployment | `vite.config.ts`, root `README.md` | Browser shows the error state while Go works | Local development proxies `/api` through Vite (`VITE_API_PROXY_TARGET`); a deployment must serve `/api` on the same origin or set `CORS_ORIGINS` in the Go service. |
| Long names, city names, or narrow screens overflowing the layout | `src/styles.css` | Horizontal scrolling or clipped cards | `minmax(0, 1fr)`, `min-width: 0`, `overflow-wrap: anywhere`, fluid type, compact pagination labels; Playwright checks at 360, 768, and 1440 px (CUF-23). |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| State ownership | One `useDirectory` hook with plain React state; a small `useFacets`; no Redux/Zustand/React Query | One list endpoint and one view; abort, debounce, URL sync, and view-state selection stay in one tested owner. |
| Routing | No router; URL query read on boot and updated with `history.replaceState` | One page, shareable filters and reload persistence without a routing dependency. |
| URL vocabulary vs API vocabulary | Page URL keeps `q`, `state`, `assets`, `page`; API builder maps to `q`, `state`, `min_assets`, `max_assets`, `sort`, `page`, `per_page` | Stable shareable URLs and one tested translation point for the real backend names. |
| Raw-to-browser data mapping | API item aliases normalize to camelCase `CreditUnion`; `meta` stays in backend names | Components read one predictable model while the wire contract stays exactly the Go team's snake_case. |
| Form controls | Native input and select elements styled with CSS | Built-in keyboard and screen-reader behavior and reliable mobile pickers. |
| Styling | One hand-written CSS file with custom properties and bundled Fontsource fonts | Original editorial identity without runtime font requests or utility-framework overhead. |
| Demo transport | Vite middleware on the real list and facets paths, fixture in `mock/` | Exercises the real fetch client and has no production bundle footprint. |
| Testing | Vitest + Testing Library for rules and gestures; Playwright for real layout and a production-preview smoke test | Fast deterministic proof per requirement plus browser-level layout proof. |

Project-level decisions are recorded in `.specs/STATE.md` as AD-001 and AD-002.
