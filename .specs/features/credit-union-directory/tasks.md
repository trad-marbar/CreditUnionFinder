# Credit Union Directory Tasks

**Approved**: 2026-12-21 - user: "Aprovo as tarefas e os testes (Recomendado)"

**Slice gate**: `npm run test`
**Run unit**: `npm run test`
**Run browser**: `npm run test:e2e -- --reporter=list`
**Build**: `npm run build; npm run typecheck; npm run lint; npm run test; npm run test:e2e`

The repository is greenfield. A baseline workspace step establishes the tooling and a minimal passing shell so the Build line is green before the first slice. It closes no requirement and is not a slice. The user directed during Execute that the agent must not commit or push; the slices are therefore delivered in the working tree for the user to commit.

## Slices

- [x] **S1** Browse the first page of credit unions from `GET /v1/credit-unions` - CUF-01, CUF-02, CUF-03
  Where: `src/config.ts`, `src/domain/catalog.ts`, `src/domain/formatters.ts`, `src/api/directory.ts` (request builder, envelope/item parser, happy fetch), `src/hooks/useDirectory.ts` (initial request and success data), `src/components/{SiteHeader,Hero,CreditUnionCard,ResultsSection,icons}.tsx`, `src/App.tsx`, `src/main.tsx`, `src/styles.css`; tests in `tests/unit/formatters.test.ts`, `tests/unit/directory-api.test.ts`, `tests/component/browse.test.tsx`.
- [x] **S2** Show loading, failure with retry, and an honest empty state - CUF-04, CUF-05, CUF-06, CUF-07
  Where: `src/api/directory.ts` (timeout, HTTP/network/schema failures), `src/hooks/useDirectory.ts` (status precedence and retry), `src/components/{LoadingState,ErrorState,EmptyState,ResultsSection}.tsx`, `src/styles.css`; tests in `tests/unit/directory-api.test.ts`, `tests/component/request-states.test.tsx`.
- [x] **S3** Filter by debounced search, state from facets, and asset tier - CUF-08, CUF-09, CUF-10, CUF-11
  Where: `src/domain/{catalog,url-state}.ts`, `src/api/{directory,facets}.ts`, `src/hooks/{useDirectory,useFacets}.ts`, `src/components/FilterBar.tsx`, `src/App.tsx`; tests in `tests/unit/{directory-api,url-state,facets}.test.ts`, `tests/component/filters.test.tsx`.
- [x] **S4** Clear every filter, let the latest request win, and synchronize validated state with the URL - CUF-12, CUF-13, CUF-14, CUF-15
  Where: `src/domain/url-state.ts`, `src/hooks/useDirectory.ts` (debounce ref, abort ownership, clear and recovery paths), `src/App.tsx`, `src/components/FilterBar.tsx`; tests in `tests/unit/url-state.test.ts`, `tests/component/{filters,url-and-race}.test.tsx`.
- [x] **S5** Page through numbered results and recover to page 1 from an out-of-range echo - CUF-16, CUF-17, CUF-18, CUF-19
  Where: `src/domain/pagination.ts`, `src/hooks/useDirectory.ts` (out-of-range correction), `src/components/{Pagination,ResultsSection}.tsx`, `src/App.tsx`, `src/styles.css`; tests in `tests/unit/pagination.test.ts`, `tests/component/pagination.test.tsx`.
- [x] **S6** Label demo data, keep it out of production, and prove accessible responsive UI - CUF-20, CUF-21, CUF-22, CUF-23
  Where: `src/config.ts`, `src/components/{DemoBanner,SiteFooter}.tsx`, `src/styles.css`, `mock/{credit-unions.ts,directory-handler.ts,vite-plugin.ts}`, `vite.config.ts`, `.env.development`, `.env.demo`, `.env.production`, `playwright.config.ts`, `tests/component/trust-and-access.test.tsx`, `tests/e2e/directory.spec.ts`, `README.md`.
  Gate also runs: `npm run test:e2e`

## Handoff

The feature's live state, written as it happens.

**Settled mid-build:** "Não faça commits e nem push, eu quem devo fazer." (user, 2026-12-21) - no git commit or push is created by the agent; commit-dependent gates (`check_commit.py`, HEAD/clean-tree proof gate) are not applied.
**Dispatched:** none
**Walked:** 2026-12-21, all six slices.
- Gates green: `npm run typecheck`, `npm run lint`, `npm run test` (12 files, 66 tests), `npm run build`, `npm run test:e2e` (6 tests: CUF-20, CUF-21, CUF-22 with axe WCAG A/AA, CUF-23 at 360/768/1440 px, browse walk, error and retry).
- Fix found in the walk: Vitest was collecting the Playwright specs in `tests/e2e`, so `npm run test` exited 1 with all tests passing. `vite.config.ts` now limits Vitest to `tests/unit` and `tests/component`.
- Contract check against `contracts/openapi.yaml` and the Go code: list fields (`id` integer, `hq_city`, `hq_state`, `members_count`, `avg_rating`, `ratings_count`, `membership_field`, `languages`), envelope `data` + `meta`, `max_assets` inclusive, `per_page=9` inside 1..100, `languages` serialized as `[]` (never `null`). All 80 seeded records pass the frontend parser.
- Integration mode checked: `VITE_DEMO_MODE=false VITE_API_PROXY_TARGET=http://127.0.0.1:8080 npm run dev` sends `/api/*` to the backend with no mock. Live run against the Go server is left to the user (Go toolchain could not be downloaded in the agent environment).
