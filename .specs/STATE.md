# STATE

## Decisions

### AD-001
- **Decision**: The frontend reads the directory through one versioned, server-side filtered and paginated endpoint, `GET {apiBaseUrl}/v1/credit-unions`, and never filters or paginates the full dataset in the browser.
- **Reason**: The Go backend owns the data and must scale to the full NCUA universe; duplicating those rules in the client would drift and force every visitor to download the dataset.
- **Trade-off**: Local UI work needs a mock that implements the HTTP contract, and every filter change is a network request with explicit loading and failure states.
- **Scope**: All frontend data access for the credit union directory and the contract handed to the Go backend.
- **Date**: 2026-12-21
- **Status**: active

### AD-002
- **Decision**: Fictional demo data is served only by Vite middleware in development or demo mode, lives outside the browser import graph, and is always paired with a persistent `Demo data` banner; production builds never enable it.
- **Reason**: The frontend must be demonstrable before the Go backend exists without presenting sample institutions as live NCUA records.
- **Trade-off**: Demo mode runs through Vite rather than a static production build, and a real production preview needs the Go API or shows the honest error state.
- **Scope**: Build modes, environment flags, demo adapter, and any screen showing sample directory records.
- **Date**: 2026-12-21
- **Status**: active

## Testing

> Established for this greenfield repository with the feature's tasks; confirmed by the user on 2026-12-21: "Aprovo as tarefas e os testes (Recomendado)". Rules live in the layer named by each requirement. No test is skipped or weakened to pass a gate.

| Code layer | Test type | Depth | Location | Command |
| --- | --- | --- | --- | --- |
| Domain rules: catalog, format, pagination window, URL state, response/facets parsers, config | unit | Every branch and boundary named by a criterion, including alias normalization and invalid payloads | `tests/unit/*.test.ts` | `npm run test` |
| React components, hooks, fetch lifecycle and URL sync | component / integration with mocked HTTP transport and fake or real timers | Every gesture and state named by a criterion: success, loading, empty, error, retry, debounce, abort race, clear, pagination, facets fallback, demo and production config, accessibility roles | `tests/component/*.test.tsx` | `npm run test` |
| Responsive layout and production build smoke | browser end-to-end with Playwright and installed Chrome/Chromium | Real computed grid columns and horizontal overflow at 360, 768, 1440 px; production preview has no demo banner or sample records | `tests/e2e/directory.spec.ts` | `npm run test:e2e` |
| Build, types, lint | build gate | No unit assertions; the build gate runs these commands | repository root | `npm run build; npm run typecheck; npm run lint` |

## Handoff

- Feature `credit-union-directory`: S1 to S6 done, all gates green on 2026-12-21. Details in `features/credit-union-directory/tasks.md`.
- No commits or pushes by the agent (user decision). Pending for the user: run the frontend against the live Go API (see root README, Front-end section) and commit.
- Out of scope for this feature, available in the API for a next one: detail page (`/credit-unions/{id}`), branches, language, product category, rating and distance filters, other sort orders.
