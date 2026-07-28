# williamkai-vue-frontend

Vue 3 SPA for personal health, fitness, nutrition, Finance, and Note tracking. The application uses Vue 3, Vite, TypeScript, Element Plus, Pinia, Tailwind CSS v4, and HttpOnly Cookie authentication.

Source code lives in `src/`. Engineering rules are in [`AGENTS.md`](AGENTS.md), canonical domain language is in [`CONTEXT.md`](CONTEXT.md), and personal learning notes are under `docs/learning/`.

## Requirements and Quick Start

- Node.js `^20.19.0` or `>=22.12.0`
- npm

```sh
npm install
npm run dev
```

The development server listens on <http://localhost:3000>. `.env.development` configures `VITE_API_BASE_URL`, which normally points to <http://localhost:8000>.

## Technology

| Category | Technology |
|---|---|
| Framework | Vue 3.5 |
| Build | Vite 7.3 |
| Language | TypeScript 5.9 |
| UI | Element Plus 2.13 |
| CSS | Tailwind CSS 4.1 through the Vite plugin |
| State | Pinia and pinia-plugin-persistedstate |
| Routing | Vue Router 4.6 |
| HTTP | Axios 1.13 |
| Charts | ApexCharts and vue3-apexcharts |
| Markdown | Vditor |
| Icons | unplugin-icons with Iconify Element Plus icons |
| Auto-import | unplugin-auto-import and unplugin-vue-components |

## Features

Module-gated features require an active `SystemModuleCode`; the navigation guard blocks unavailable routes.

| Feature | Access | Responsibility |
|---|---|---|
| `home` | Public | Home, About, public Notes, guides |
| `auth` | Public | Login, logout, Turnstile |
| `onboarding` | Authenticated | Initial User profile and body setup |
| `user` | Authenticated | Profile, avatar, password, Module applications |
| `food-library` | `FOOD_LIB` | Public FoodItem Wiki, root creation, personal Forks |
| `exercise-library` | `EXERCISE_LIB` | Public Exercise Wiki, root creation, personal Forks |
| `diet-log` | `DIET_LOG`, `BODY_METRIC`, `FOOD_LIB` | Daily Diet Logs, Basket, nutrition summaries |
| `workout-log` | `WORKOUT_LOG`, `EXERCISE_LIB` | Workout Sessions, Sets, history |
| `body-metric` | `BODY_METRIC` | BodyMetrics, BMR, TDEE, calorie targets |
| `note` | `NOTE` | Vditor Notes, tags, private and public visibility |
| `file` | `FILES` | File uploads |
| `finance` | `FINANCE` | Accounts, Transactions, Budgets, Goals |
| `analytics` | Any relevant health Module | Module-aware charts and summaries |
| `admin` | Admin Role | Users, Roles, Module access, Files |

## Architecture and Data Flow

```text
View
  -> composable             # state and workflow
    -> feature api          # HTTP only
      -> core/http/request  # Axios, Cookies, refresh queue, errors
        -> backend REST API
```

```text
router.beforeEach
  -> mergeRouteMetaFromMatched()
  -> evaluateRouteAccess()
    -> allow, or redirect with one feedback message
```

Layer contract:

- `api/`: HTTP calls only; no `ElMessage` or business logic.
- `composables/`: state, workflows, API calls, and async feedback.
- `views/`: page assembly only.
- `components/`: props in, events out; no API calls or async feedback.
- `core/`: pure infrastructure without business semantics.

## Directory Structure

```text
src/
├── assets/                # global CSS and static assets
├── components/
│   ├── Base/              # shared presentation components
│   ├── Layout/            # headers and layout UI
│   └── ThemeToggle/
├── composables/           # logic shared by at least two features
├── core/
│   ├── http/              # Axios, errors, response handling
│   ├── router/            # pure route guard logic
│   ├── ui/                # shared feedback helpers
│   ├── utils/             # pure utilities
│   ├── constants.ts
│   └── types.ts
├── features/              # product feature boundaries
├── layouts/               # MainLayout, AdminLayout, BlankLayout
├── router/index.ts        # feature route assembly and beforeEach
└── stores/                # auth, theme, noteReader
```

Each feature normally uses:

```text
features/<name>/
├── api/                   # HTTP only
├── composables/           # state and workflow
├── components/            # feature-specific UI
├── views/                 # page assembly
├── types/                 # request and response DTOs
└── routes.ts              # imported by router/index.ts
```

`analytics` is a documented exception: one route and `AnalyticsView`, with components grouped by `workout/`, `diet/`, `insights/`, and `shared/`. New features start from `docs/templates/feature/`, outside `src/features/` so Vite does not scan template symbols.

## Core Infrastructure

`src/core/` contains infrastructure only:

| Path | Responsibility |
|---|---|
| `core/http/request.ts` | Axios singleton, `withCredentials`, `AUTH_TOKEN_EXPIRED` refresh queue and retry, delegates errors |
| `core/http/handlingErrors.ts` | Converts Axios errors to `ElMessage` / `ElMessageBox`; owns `SILENT_CODES` |
| `core/http/errors.ts` | Frontend `AppError` contract |
| `core/types.ts` | Shared types: Role, Module, pagination, RouteMeta, Turnstile |
| `core/constants.ts` | Site-wide constants and display maps |
| `core/router/navigationGuard.ts` | Pure `evaluateRouteAccess` and `mergeRouteMetaFromMatched` |
| `core/router/modulePageDependencies.ts` | Shared `MODULE_PAGE_DEPENDENCY_HINTS` |
| `core/utils/date.ts` | Date and time utilities |
| `core/utils/iconDisplay.ts` | Decides whether a string renders as an image |
| `core/ui/messageBoxDefaults.ts` | Shared dialog defaults |
| `core/ui/appErrorFeedback.ts` | Adds a composable toast only for errors not handled globally |
| `core/ui/confirmDelete.ts` | Delete confirmation, API call, and single feedback owner |

Import infrastructure through `@/core/...`.

## Authentication and HTTP

| Mechanism | Contract |
|---|---|
| Cookies | Backend issues HttpOnly `access_token` and `refresh_token`; frontend never reads or stores JWT strings |
| Axios | `withCredentials: true`; never inject an Authorization header |
| Refresh | On `AUTH_TOKEN_EXPIRED`, independent `authTransport` calls `/v1/auth/refresh`; one queue waits for one refresh, replaces the Pinia User with returned `UserInfo`, then retries requests |
| Logout | Call `authAPI.logout()` first, then clear the store and navigate |
| Persistence | Persist only the User object; `refreshSuccess` replaces rather than merges the session |
| Turnstile | Login uses Cloudflare Turnstile; `window.turnstile` types live in `core/types.ts` |

## Routing and State

Route meta fields:

| Field | Meaning |
|---|---|
| `requiresAuth` | Authenticated only |
| `requiresGuest` | Logged-out only |
| `allowedRoles` | Role allowlist |
| `requiredModule` | One required Module |
| `requiredModulesAny` | At least one Module |
| `requiredModulesAll` | Every listed Module |
| `skipGenderGate` | Skip profile-completion gate while preserving inherited auth |

MainLayout owns general feature routes; AdminLayout owns Admin routes; onboarding routes sit outside both. Every new `routes.ts` must be imported and spread into the correct layout in `router/index.ts`.

| Store | Responsibility |
|---|---|
| `useAuthStore` | User session, Role, Modules, login state, `hasModule`, session actions |
| `useThemeStore` | Persisted light / dark preference |
| `useNoteReaderStore` | Temporary Note-reader state |

## Shared Base Components

`unplugin-vue-components` registers Base components by filename. The template tag must match exactly:

| Component | Purpose |
|---|---|
| `BasePageHeader` | Page heading |
| `BaseLogo` | Brand logo |
| `BaseCard` | Shared card shell |
| `BaseCardActions` | Card edit / delete actions |
| `BaseListItem` | List row shell |
| `BaseListActions` | Row actions |
| `BaseListToolbar` | Search and create toolbar |
| `BaseFormDialog` | Form dialog shell |
| `BasePagination` | `useBaseList` pagination |
| `BaseLoading` | Loading state |
| `BaseEmptyState` | Empty state |
| `BaseTocList` | Table of contents |
| `BaseChart` | Line and bar charts |
| `BaseDonutChart` | Donut chart |

Old short aliases such as `PageHeader`, `AppLogo`, `ListActions`, `CardActions`, and `AppTocList` are invalid.

## Shared Composables

| Composable | Purpose |
|---|---|
| `useBaseList` | Paginated fetch, search, latest-result protection, delete confirmation, error feedback |
| `useAppToc` | TOC scrolling and active-section tracking |
| `useResponsiveDatePickerPlacement` | Cross-feature responsive picker placement |
| `useDebouncedCallback` | Debounce scheduling with unmount cleanup |

Promote code here only after two different features use it.

## Vite Auto-Imports

`vite.config.ts` auto-imports:

- Vue Composition API, Vue Router helpers, Pinia helpers, `ElMessage`, and `ElMessageBox`.
- Named exports under `src/composables/**`, `src/features/**/composables`, and `src/stores/**`.
- Components under `src/components`, feature component folders, and layouts.
- `<i-ep-*>` icons from the installed Element Plus Iconify collection; `autoInstall` is disabled for offline CI.

Still import types, `@/core/*`, feature APIs, feature types, and files outside configured directories manually. Vite generates `src/auto-imports.d.ts` and `src/components.d.ts`.

## Commands and Environment

| Command | Purpose |
|---|---|
| `npm run dev` | HMR development server on port 3000 |
| `npm run type-check` | `vue-tsc --build`, matching production type checking |
| `npm test` | Vitest watch mode |
| `npm run test:run` | Run all Vitest specs once |
| `npm run test:coverage` | Run all specs with the full `src/` V8 coverage gate |
| `npm exec -- vue-tsc --noEmit` | Fast non-writing type scan |
| `npm run lint` | ESLint with fixes |
| `npm exec -- eslint .` | Non-writing ESLint check |
| `npm run format` | Prettier for `src/` |
| `npm run build` | Type check and production build |
| `npm run build-only` | Vite build without type check |
| `npm run preview` | Preview `dist/` |

完整測試分層、coverage 契約、已保護工作流與優先缺口請見 [`docs/testing.md`](docs/testing.md)。

| Variable | Contract |
|---|---|
| `VITE_API_BASE_URL` | Optional local fallback to `http://localhost:8000`; required at production build, with an explicit empty string for same-origin proxy |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key |
| `VITE_APP_VERSION` | Injected from `package.json`; do not set manually |

Types live in `src/vite-env.d.ts`.

## Pre-Deploy Check

```sh
npm ci
export VITE_API_BASE_URL=https://api.example.com
npm run test:coverage
npm run type-check
npm exec -- eslint .
npm run build
```

Minimum gate: `npm ci && npm run test:coverage && VITE_API_BASE_URL=... npm run build`. Build fails fast if the production API variable is missing.

## Change Impact

| Changed | Also verify |
|---|---|
| `AutoImport.dirs` | New composable / store paths; `AGENTS.md` |
| `Components.dirs` | Component resolution and Base filenames |
| Icon collections | Template prefixes and installed `@iconify-json/*` |
| `SystemModuleCode` | Route meta, navigation, `hasModule`, backend codes, dependency hints |
| Navigation guard | `router/index.ts` feedback and redirect behavior |
| Module dependency hints | User Module square and Home guides |
| HTTP refresh / Cookie code | Login, logout, expiry, backend Cookie names and error codes |
| Auth store | Header state, guards, Module checks, logout API order |
| Route child order | Priority when patterns overlap |
| Feature `routes.ts` | Import and spread into the correct Layout |
| Analytics subdomains | Correct component folder, Tab, and Module visibility |
| `index.html` metadata | Product brand and deployment domain |
| TypeScript paths | Vite alias remains aligned |
| `package.json` version | Vite injects `VITE_APP_VERSION`; no second edit |

## IDE

Use VS Code with Vue (Official) / Volar and disable Vetur. Vue.js devtools is recommended for Chromium or Firefox.
