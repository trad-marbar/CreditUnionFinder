# Credit Union Directory Specification

**Approved**: 2026-12-21 - user: "Aprovo a spec alinhada ao OpenAPI (Recomendado)"

## Problem Statement

People looking for a member-owned alternative to a traditional bank have no quick way to browse U.S. credit unions by place, name, or financial size. This feature gives them a focused directory that shows the facts needed to shortlist a credit union and is honest about loading, empty, and failed requests.

## Goals

- [ ] A visitor can browse a paginated directory of U.S. credit unions and read each institution's location, total assets, membership, member rating, membership field, and languages from the implemented summary API.
- [ ] A visitor can narrow results with a name-or-city search, a state, and an asset-size tier, and can clear every filter in one action.
- [ ] Loading, success, empty, and error states are visibly distinct; a failed request never looks like an empty directory.
- [ ] The frontend consumes one documented HTTP endpoint, so the Go developer can implement the backend independently.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Go backend, NCUA data ingestion, database, and production hosting | Owned by another developer; this repository delivers the React frontend against the v1 API they supplied. |
| Credit union detail page, branches endpoint, reviews, or application flows | Not requested for this MVP; the backend's detail and branches endpoints are not consumed. |
| Website links or branch counts on directory cards | The implemented `CreditUnionSummary` exposes neither. They live on the detail and branches endpoints, which are outside the MVP. |
| User accounts, saved searches, favourites, or email alerts | Not requested; no authentication is in scope. |
| Map view, geolocation, or distance search | The chosen filters are search, state, and asset size. |
| Extra filter controls for city, language, product category, minimum rating, membership field, proximity, or custom sorting | The backend exposes these parameters, but the user chose to keep the MVP to search, state, and asset tier; ordering is fixed to `sort=name`. |
| Portuguese interface or Brazilian credit cooperatives | The user chose the U.S. NCUA universe with an English interface. |
| Admin tools or editing directory data | The directory is read-only for visitors. |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Show the empty state when the directory request fails | CUF-05 |
| N2 | Present sample data as live NCUA records | CUF-20, CUF-21 |
| N3 | Leave the user on a page outside the result range after filtering | CUF-12, CUF-19 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `GET /api/v1/credit-unions` accepts `q`, `state`, `min_assets`, `max_assets`, `sort=name`, `page`, and `per_page`; filters before paginating; uses inclusive `min_assets >=` and `max_assets <=`; and returns `{ data, meta: { page, per_page, total, total_pages } }` | production | Actual Go implementation at `aa807d3`: `backend/internal/service/creditunions.go` (`parseList`, `List`) and `backend/internal/store/creditunions.go` (`buildWhere`, `List`); `contracts/openapi.yaml` path `/api/v1/credit-unions`. The seed creates 80 fictional SQLite records. |
| `GET /api/v1/facets` returns `{ data: { states: [{ value, count }], languages, product_categories, membership_fields, asset_range } }`; Go omits an empty state label | production | Actual Go implementation at `aa807d3`: `backend/internal/httpapi/handlers.go` (`facets`) and `backend/internal/store/creditunions.go` (`Facets`), with `model.FacetValue.Label` marked `omitempty`; `contracts/openapi.yaml` schema `Facets`. The frontend fills state names from its catalog (CUF-10). |
| A list item is `model.CreditUnionSummary`: integer `id`, `name`, `hq_city`, `hq_state`, `total_assets`, `members_count`, `avg_rating`, `ratings_count`, `membership_field`, and `languages`; it does not include branches or a website | production | Actual Go implementation at `aa807d3`: `backend/internal/model/model.go` (`CreditUnionSummary`) and `contracts/openapi.yaml` schema `CreditUnionSummary`. The frontend consumes those fields (CUF-02). |
| Invalid list filters return HTTP 400 with `{ error: { code: "invalid_parameters", message, details } }`; server failures use `internal_error` or `timeout` with the matching non-2xx status | production | Actual Go implementation at `aa807d3`: `backend/internal/service/creditunions.go` (`ValidationError`), `backend/internal/httpapi/respond.go`, and `backend/README` error section in the root `README.md`. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Supported geography options | State options come from `GET /api/v1/facets` with counts; Go omits labels so names resolve from the frontend catalog. When facets cannot supply usable entries, fall back to the 50 states, District of Columbia, and Puerto Rico with no counts | Uses the backend's own facet endpoint as the source of available values while keeping the filter operable during a facets outage | y - Q9 delegated |
| Facets payload variants accepted | Actual `data.states` entries `{ value, count }` with optional `label`; the reader also accepts a top-level `states`, `code`/`name` keys, and a code-to-count map | Covers the implemented Go response without blocking on an envelope variant | y - Q9 delegated |
| List item fields consumed | Integer `id` normalized to a string key; `name`, `hq_city`, `hq_state`, `total_assets`, `members_count`, `avg_rating`, `ratings_count`, `membership_field`, and `languages` from `CreditUnionSummary` | The pulled backend code and OpenAPI are authoritative and supersede the field names guessed in Q8 | y - Q9 delegated |
| Asset tier boundaries | Labels `Under $100M`, `$100M–$500M`, `$500M–$1B`, `$1B+` with lower bound inclusive and next boundary exclusive. Because Go applies `max_assets <=`, the frontend sends the largest whole dollar below the next boundary: `max_assets=99999999`, `499999999`, `999999999` for the first three tiers, and no maximum for `$1B+` | Preserves non-overlapping whole-dollar tiers on the implemented inclusive API | y - Q9 delegated |
| Original visual direction | Warm ivory canvas, deep forest green, citron accent, serif display headings, sans-serif interface and tabular numerals | The user asked for an original identity and supplied no capture | y - Q4 delegated |
| Frontend development with sample data | Demo mode implements the consumed list and facets responses locally and labels the screen. When proxying to the Go API's fictional seed during local development, demo mode stays on so the same banner labels those records. Production uses the configured API base URL with demo mode off | The backend's seed explicitly uses fictional records; the banner prevents visitors from mistaking samples for live NCUA data | y - Q9 delegated |
| Layout density | `pageSize=9`; one card column below 640 px, two from 640 px to 1023 px, three from 1024 px upward | Fits the chosen card grid and keeps page numbers useful | y - Q3 delegated |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 Universe and interface language: "EUA (NCUA), interface em inglês (Recomendado)" - criteria CUF-01, CUF-02, CUF-03, CUF-08, CUF-10; Out of Scope.
- Q2 Filters in the MVP: "Busca + estado + faixa de ativos (Recomendado)" - criteria CUF-08, CUF-09, CUF-10, CUF-11, CUF-12.
- Q3 Results presentation: "Cards em grade + paginação numerada (Recomendado)" - criteria CUF-01, CUF-02, CUF-16, CUF-17, CUF-18, CUF-23.
- Q4 Visual reference: "Sem captura; criar identidade própria (Recomendado)" - criteria CUF-22, CUF-23 and the visual-direction assumption.
- Q5 Limits that must never happen: "Concordo com os três limites (Recomendado)" - N1 carried by CUF-05, N2 carried by CUF-20 and CUF-21, N3 carried by CUF-12 and CUF-19.
- Q6 Actual backend API supplied by the user: "Informações do endpoint. Endpoints (v1) GET /api/v1/credit-unions — lista paginada. Query params: q (busca por nome/cidade), state, city, language, product_category, min_assets, max_assets, min_rating, membership_field, has_branch_near (lat, lng, radius_km), sort (name, -total_assets, -avg_rating, distance), page, per_page (máx. 100). GET /api/v1/credit-unions/{id} — detalhe completo (com branches, produtos, idiomas, canais, selos e últimas avaliações). GET /api/v1/credit-unions/{id}/branches — agências, com filtro por estado/cidade. GET /api/v1/facets — valores disponíveis para os filtros (estados, idiomas, categorias de produto, campos de associação) com contagem. Serve para o front montar os filtros. GET /api/v1/health — status e versão. Resposta de lista: { "data": [...], "meta": { "page", "per_page", "total", "total_pages" } }. Erros: { "error": { "code", "message", "details" } } com status HTTP correto (400 para filtro inválido, 404 para id inexistente)." - criteria CUF-01, CUF-03, CUF-10, CUF-11, CUF-16 through CUF-19; External behavior; Out of Scope.
- Q7 Filter scope against the real API: "Manter busca + estado + faixa de ativos (Recomendado)" - criteria CUF-01, CUF-08 through CUF-12; Out of Scope for the other parameters and endpoints.
- Q8 List item fields: "Usar os campos que eu listei na pergunta" - criterion CUF-02 and the list-item aliases assumption.
- Q9 Pulled backend repository and OpenAPI are authoritative: "O developer do back-end subiu demanda, da uma olhada no repositorio, rode git pull" - criteria CUF-01, CUF-02, CUF-10, CUF-11; External behavior; Assumptions above; `contracts/openapi.yaml`; Out of Scope for website links and branch counts on cards. This supersedes the field names and envelope details guessed in Q6–Q8 where they differ from `contracts/openapi.yaml` and the Go code.

## User Stories

### P1: Browse and read the directory ⭐ MVP

**User Story**: As a person comparing credit unions, I want to open the directory and read each institution's key facts so that I can decide which ones deserve a closer look.

**Why P1**: Without a readable first page there is no product.

**Acceptance Criteria**:

1. **CUF-01** WHEN the app opens with no query parameters THEN the system SHALL request `GET {apiBaseUrl}/v1/credit-unions?sort=name&page=1&per_page=9` and render exactly one card per returned `data` item, in response order.
2. **CUF-02** WHEN a credit union card renders THEN the system SHALL show its name, `hq_city, hq_state`, total assets as compact USD from `total_assets`, members as an en-US compact count from `members_count`, the label `Member rating` with `avg_rating` formatted to one decimal and the `ratings_count` value followed by `rating` or `ratings`, the non-empty `membership_field`, and the language names resolved from the `languages` codes separated by ` · `; when `languages` is empty it SHALL show `Languages not listed`.
3. **CUF-03** WHEN a successful response has `meta.total` greater than zero THEN the system SHALL show `Showing X–Y of T credit unions` with X=(meta.page−1)×meta.per_page+1, Y=min(meta.page×meta.per_page,meta.total), T formatted with en-US thousands separators, and `credit union` instead of `credit unions` only when T equals 1.

**Independent Test**: Open `/` with the demo API and see nine cards, their formatted facts, languages or the `Languages not listed` fallback, and a summary that matches the response totals.

---

### P1: See honest request states and recover ⭐ MVP

**User Story**: As a visitor, I want clear loading, empty, and error feedback so that I know whether the directory is still working, has no matches, or failed.

**Why P1**: An empty-looking screen during an outage misleads the visitor about the data.

**Acceptance Criteria**:

1. **CUF-04** WHILE a directory request is pending the system SHALL show a loading state with the text `Loading credit unions…` inside a `role="status"` region, skeleton cards marked as decoration, and `aria-busy="true"` on the results region, and SHALL NOT show the empty state.
2. **CUF-05** IF a directory request fails with a non-2xx HTTP status, a network rejection, no response within 10 seconds, or a response that does not match the directory schema THEN the system SHALL replace the results with an alert titled `We couldn't load credit unions` and a `Try again` button, and SHALL NOT show `No credit unions found`.
3. **CUF-06** WHEN the user activates `Try again` on the error state THEN the system SHALL repeat the request with the current filters and page, show the loading state, and on success render those results.
4. **CUF-07** WHEN a successful response has `meta.total` equal to zero THEN the system SHALL render the empty state titled `No credit unions found` with the guidance `We couldn't find any credit unions matching your filters. Try a different search, state, or asset size.` and a `Clear all filters` button, with no cards and no pagination.

**Independent Test**: Use the demo API with an artificial delay to see the loading skeletons, force a failure to see the alert and recover with `Try again`, then choose filters that match nothing to see the empty state.

---

### P1: Refine the directory with search, state, and asset size ⭐ MVP

**User Story**: As a visitor, I want to narrow the list by name or city, state, and asset size so that I only compare relevant credit unions.

**Why P1**: Filtering is the core job of the finder.

**Acceptance Criteria**:

1. **CUF-08** WHEN the user types a non-blank search term and then makes no further keystroke for 300 ms THEN the system SHALL request page 1 with `q` set to the trimmed term and render the returned matches.
2. **CUF-09** WHEN the search input is empty or contains only whitespace after a search was applied THEN the system SHALL omit `q` from the request and load page 1.
3. **CUF-10** WHEN the app starts THEN the system SHALL request `GET {apiBaseUrl}/v1/facets` and populate the state select from its `data.states` entries, resolving each state name from the U.S. catalog when Go omits the label, and showing the state name with its count; IF that request fails or returns no usable state entries THEN the select SHALL contain the 50 states, District of Columbia, and Puerto Rico without counts; WHEN the user selects a state THEN the system SHALL request page 1 with `state` set to that state's two-letter code and render the returned matches; selecting `All states` SHALL omit `state`.
4. **CUF-11** WHEN the user selects an asset tier THEN the system SHALL request page 1 with these inclusive bounds: `Under $100M` sends only `max_assets=99999999`; `$100M–$500M` sends `min_assets=100000000` and `max_assets=499999999`; `$500M–$1B` sends `min_assets=500000000` and `max_assets=999999999`; `$1B+` sends only `min_assets=1000000000`; `All asset sizes` omits both.
5. **CUF-12** WHEN the user activates `Clear all filters` in the filter toolbar or the empty state THEN the system SHALL reset search, state, and asset tier to their defaults, omit all filter parameters, request page 1, and show the default first page on success.

**Independent Test**: Type a city or credit union name, choose a state and each asset tier in turn, verify the cards and request parameters, then use `Clear all filters` and see the full first page return.

---

### P1: Keep the latest choice and share it through the URL ⭐ MVP

**User Story**: As a visitor, I want the newest filter choice to win and the URL to preserve my view so that slow responses or a refresh never show stale or invalid results.

**Why P1**: Search is asynchronous and filters change the valid page range; stale responses corrupt both.

**Acceptance Criteria**:

1. **CUF-13** WHEN a newer directory request starts THEN the system SHALL abort the earlier in-flight request or ignore its response so that only the latest request's data or error updates the screen, and an abort caused by supersession SHALL NOT show the error state.
2. **CUF-14** WHEN filters or page change THEN the system SHALL write `q`, `state`, `assets`, and `page` to the URL, omitting default values, and WHEN the app opens or reloads from such a URL THEN the system SHALL restore the controls and issue the equivalent API request.
3. **CUF-15** IF URL parameters contain an unsupported `state`, an unsupported `assets` value, a blank or over-80-character `q`, or a `page` that is not an integer from 1 to 10000 THEN the system SHALL replace those values with their defaults (empty search, all states, all asset sizes, page 1) and SHALL NEVER send an invalid value to the API.

**Independent Test**: Type quickly while an earlier response is held back and confirm only the latest query renders; then copy the filtered URL into a new tab and see the same controls and results.

---

### P2: Move through numbered result pages

**User Story**: As a visitor with many matches, I want numbered pagination so that I can move through the directory without losing my filters.

**Why P2**: The first page is useful alone; pagination unlocks the whole directory.

**Acceptance Criteria**:

1. **CUF-16** WHEN a successful response has `meta.total_pages` greater than 1 THEN the system SHALL show numbered pagination below the cards with `Previous`, the page items, and `Next`, marking the current page with `aria-current="page"`; WHEN `meta.total_pages` is 1 or 0 THEN the system SHALL hide the pagination.
2. **CUF-17** WHEN `meta.total_pages` is greater than 7 THEN the page list SHALL always include pages 1 and `meta.total_pages`, the current page and its immediate neighbours, and replace each run of omitted pages with one non-interactive `…`; for the first four pages the list SHALL be `1 2 3 4 5 … N`, for the last four pages `1 … N-4 N-3 N-2 N-1 N`, and otherwise `1 … C-1 C C+1 … N`; WHEN `meta.total_pages` is 7 or fewer THEN the list SHALL show every page once in ascending order.
3. **CUF-18** WHEN the user activates a numbered page, `Next`, or `Previous` THEN the system SHALL request that page with the active filters and render the returned items, summary, and pagination for the new page; `Previous` SHALL be disabled on page 1 and `Next` SHALL be disabled on the last page.
4. **CUF-19** IF a successful response echoes a requested `meta.page` greater than its `meta.total_pages`, with `meta.total_pages` greater than zero THEN the system SHALL keep the active filters, replace the page with 1, request page 1, and SHALL NOT render the out-of-range page as results.

**Independent Test**: With more than nine matches, move with `Next`, a numbered page, and `Previous`; apply filters that reduce the page count while a high page is requested (or open a stale URL) and confirm the view returns to page 1.

---

### P2: Trust the data source and use the directory on any device

**User Story**: As a visitor, I want to know when I am looking at sample data and to navigate the directory with a keyboard, screen reader, or small phone so that the tool is honest and usable for everyone.

**Why P2**: The demo must never be mistaken for production data, and the directory must remain accessible after the core flow works.

**Acceptance Criteria**:

1. **CUF-20** WHERE demo mode is enabled by `VITE_DEMO_MODE=true` in Vite's development or demo mode THEN the system SHALL show a persistent banner with `Demo data` and `Sample credit unions, not live NCUA records.` and obtain results only from the local mock of the directory contract.
2. **CUF-21** WHILE demo mode is disabled or Vite's mode is production THEN the system SHALL send directory requests only to the configured `VITE_API_BASE_URL` (default `/api`), show no demo banner, and never render bundled sample credit unions; an unavailable API SHALL produce the error state.
3. **CUF-22** The system SHALL give every filter, pagination control, and action an accessible name, make every control operable by keyboard, expose filter labels, announce result counts and loading or error status in live regions, and show a visible focus indicator on interactive controls.
4. **CUF-23** The system SHALL render without horizontal page overflow at viewport widths of 360 px, 768 px, and 1440 px, showing one card column below 640 px, two columns from 640 px to 1023 px, and three columns from 1024 px upward.

**Independent Test**: Run the demo and confirm the banner is always visible; build without demo mode and confirm it disappears and the API base is used; tab through every control and check the layout at 360, 768, and 1440 px.

---

## Sources

- The user's brief in chat: a software that lists credit unions with filters, results, and an empty state; React with TypeScript and Vite frontend in this monorepo; the Go backend is delivered by another developer and the frontend must state what endpoint it needs.
- The other developer's actual v1 API details, supplied by the user in chat after the first spec approval and recorded verbatim under `## Answers` Q6. This supersedes the initial invented parameter names and response envelope.
- The visual reference question was answered with "Sem captura; criar identidade própria (Recomendado)". No screenshot, wireframe, or brand asset was supplied; the interface is an original design.
- The methodology followed is Tech Leads Club's `tlc-spec-driven` ([registry](https://agent-skills.techleads.club/), [source](https://github.com/tech-leads-club/agent-skills)).
