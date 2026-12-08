# Job Tracker: frontend

[Back to the main README](../README.md)

React 19 + TypeScript single-page app for the Job Tracker API, built with Vite. It runs against the Spring Boot
backend, or, in demo mode, entirely in the browser (that is what GitHub Pages serves).

## Scripts

Requires Node 26 (the version CI uses).

```bash
npm ci
npm run dev                # http://localhost:5173, proxies /api to the backend on localhost:8080
npm run dev:demo           # the demo at http://localhost:5173/job-tracker/, no backend needed
npm run lint               # oxlint
npm test                   # Vitest in jsdom, once
npm run test:watch         # Vitest, rerunning on every change
npm run check:contrast     # WCAG contrast of the colour tokens in both themes
npm run build              # type check (tsc -b) and production build
npm run build:demo         # the GitHub Pages build
npm run screenshots        # redo the README screenshots from the demo (needs Chrome, Edge or Chromium)
npm run api:generate       # regenerate src/shared/api/schema.d.ts from a running backend
```

CI runs lint, the tests, the contrast check and both builds on every push and pull request.

## Structure

```
src/
  features/          one folder per area: applications, dashboard (Today), documents, companies, contacts,
                     auth, settings; each with its pages, components, API calls and types
  shared/
    api/             fetch wrapper, RFC 9457 error messages, generated OpenAPI types
    layout/          app shell (sidebar, phone bottom bar), page header, navigation
    status/          recruitment statuses: labels, phase colours, icons, chips
    theme/           light / dark / system preference
    ui/              page states, toasts, confirm dialog, tabs, action menu, conflict notice, shared list styles
  styles/tokens.css  design tokens for both themes
  demo/              the in-browser API of the demo
  test/              test setup: jsdom stand-ins for browser APIs (polyfills.ts), checks of the test environment
```

Tests sit next to the code they test (`listQuery.ts` → `listQuery.test.ts`) and import from `vitest` explicitly,
without globals. `vitest.config.ts` adds the test settings to `vite.config.ts` and fixes the time zone to
`Europe/Warsaw`, since dates are shown in local time.

Pages fetch what they show through small hooks and the typed API functions of their feature; there is no global
state library. Authentication lives in `features/auth`: the access token is kept in memory only, and a `401` renews
the session once through the httpOnly refresh cookie before the request is retried.

## Styling

- **Tokens** in `src/styles/tokens.css` define every colour with `light-dark()`, so both themes live side by side
  and `color-scheme` picks one (the system setting, or the choice in Settings).
- **Components** use CSS Modules next to the component; `src/index.css` keeps only the base layer (type, form
  controls, buttons, focus, dialogs).
- **Phase colours**: each pipeline phase has one colour, set with `data-status-color`, and every chip, dot, stepper
  marker and list edge reads it from the same variables.
- **Accessibility**: visible keyboard focus, 44 px touch targets, and `scripts/check-contrast.mjs` measuring the
  WCAG contrast of the token pairs in use (text 4.5:1, meaningful UI edges 3:1) in both themes.

## Demo mode

`vite --mode demo` builds the same app under `/job-tracker/` with an API that answers in the browser:

- `src/demo/startDemoApi.ts` wraps `window.fetch` and hands every `/api` request to
  [MSW](https://mswjs.io/) handlers (`getResponse`), so no service worker is needed;
- the handlers follow the backend's rules (status history, validation, problem responses) over a store seeded
  relative to today, saved in `localStorage`;
- "Reset demo data" in the banner brings the sample back.

The demo code is loaded only in demo builds; the production bundle does not contain it.
