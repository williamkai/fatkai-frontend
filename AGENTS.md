# williamkai-vue-frontend — Agent Rules

Single source of truth for AI coding agents (Cursor, Claude Code, Codex CLI, Copilot CLI, …) working in this repo.
Agent-facing rules stay in English to save tokens. User-facing responses and durable reports still follow the Traditional Chinese output rules below.

## Response Language

- Reply to the user in **Traditional Chinese (繁體中文)**. Code and code comments may stay in English unless the surrounding code is already Chinese.
- Write user-readable artifacts, including `docs/code-review/current.md`, in concise Traditional Chinese. Keep code, identifiers, file paths, commands, and fixed machine-readable tokens in English when clearer or required.
- Exceptions requiring Chinese **output** are called out explicitly in the playbooks under `docs/agent-playbooks/`.

## Agent Tool Adapters

| Tool                               | Entry point                                                           | Rule                                                        |
| ---------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Codex and other `AGENTS.md` agents | `AGENTS.md`, `.agents/skills/`                                        | Read this file directly; load project skills on demand.     |
| Claude Code                        | `CLAUDE.md`, `.claude/commands/`                                      | Imports this file; commands only activate shared workflows. |
| Cursor                             | `AGENTS.md`, `.agents/skills/`, `.cursor/rules/`, `.cursor/commands/` | Shared skills plus activation metadata and thin commands.   |
| GitHub Copilot                     | `.github/copilot-instructions.md`, `.agents/skills/`                  | Thin repository adapter plus shared project skills.         |

Never duplicate shared rules in an adapter. Update `AGENTS.md` or the canonical playbook once.

## Reference Index

| Topic                                                                                                                                                  | Location                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Directory responsibilities, `core/` and `config/` file tables, Base component list, auth flow, change-impact table                                     | `README.md`                                                                                            |
| Vite auto-import config                                                                                                                                | `vite.config.ts` header comment + `README.md` → "Vite Auto-Imports"                                    |
| Domain language / ubiquitous language                                                                                                                  | `CONTEXT.md`                                                                                           |
| Offline module scope, UI behavior, conflicts, and Finance Local-Only — read before offline/local-storage/sync changes | `docs/offline-sync-status.md` |
| Local Mirror decisions, storage responsibilities, BMR calculation, and dependent pushes — read before changing mirror/pull-sync design | `docs/local-mirror-sync-design.md` |
| Commit message SOP                                                                                                                                     | `docs/agent-playbooks/commit-message.md`                                                               |
| Release SOP                                                                                                                                            | `docs/agent-playbooks/release.md`                                                                      |
| Code review SOP                                                                                                                                        | `docs/agent-playbooks/review-process.md`                                                               |
| Deep code review skill                                                                                                                                 | `.agents/skills/deep-code-review/SKILL.md`                                                             |
| Task modes (`/feature`, `/api`, `/debug`, `/doc`, `/deep-review`)                                                                                      | `docs/agent-playbooks/task-modes.md`                                                                   |
| Pre-merge check                                                                                                                                        | `npm run type-check` (`vue-tsc --build`, same as production build)                                     |

## Documentation Authority (for review / new features)

| Tier             | Source                                                 | Use                                                                                             |
| ---------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Required reading | root `README.md`, `CONTEXT.md`, this file, source code | architecture, terminology, current rules                                                        |
| Reference        | `docs/code-review/current.md`                          | unresolved findings and continuation point; cleared once fixed, no historical reports kept      |
| Reference        | `docs/code-review/optimization-backlog.md`             | non-bug optimization candidates deferred during folder-by-folder review; decided together later |
| Reference        | `docs/decisions/known-design-decisions.md`             | intentional designs, deferred items, easy-to-misjudge exceptions                                |
| Reference        | `docs/learning/`                                       | personal learning notes, may be outdated; code changes follow this file instead                 |

Every finding must cite a `file:line` the agent actually read.

## Editing Policy

- Make minimal, targeted edits. Never rewrite an entire file for a task that only requires changing a few lines.
- Run `npm run type-check` (`vue-tsc --build`, same as `build`) to verify types before finishing any task.

## Branches, PRs and CI

- Daily work: branch off `dev`, push, open a PR into `dev`. `.github/workflows/ci.yml` runs on PRs into `dev`/`main` and on pushes to `dev`/`main`: `npm run build` (includes type-check), `npx eslint .`, `npm run lint:cycles`, `npm run test:coverage`. Merge only on green.
- Merging a PR into `dev` never deploys. Anything that advances `main` is the production deploy (Cloudflare Pages builds and publishes immediately), whether by a push or by merging a PR into `main`, and CI cannot stop it. Keep `dev` green and run the quality gate in `docs/agent-playbooks/release.md` before `main` moves.
- Tags and version bumps are made on the release commit during a release, never on a PR (a PR can only carry labels). The frontend tag does not trigger a deployment.
- Coverage thresholds in `vitest.config.ts` were reset once to the measured values (2026-10-23, maintainer decision, because the previous ones were not being met). From now on they may be raised but never lowered. Never skip, disable, or weaken a test to turn CI green. `npm run lint` uses `--fix`; CI runs `npx eslint .` without it.

## Type Safety

- All props, emits, function parameters, and return values must have explicit TypeScript types.
- `any` is forbidden. Use `unknown` or a proper type instead.

## Error Handling

- NEVER swallow errors.
- Route API errors through `handleError` or `useBaseList`'s built-in handling.
- The composable layer must NOT duplicate `ElMessage` for errors already handled by those utilities.

## Always Forbidden

- ❌ View or component layer calling `request` or `api.*` directly — must go through a composable.
- ❌ Component layer calling `ElMessage` — feedback is owned by the composable layer. Sole exception: a form component may show `ElMessage.warning` for synchronous, client-only input validation before it emits (known-design §4). Views are not covered.
- ❌ API layer containing `ElMessage` or business logic.
- ❌ Duplicate `ElMessage` for the same user action across a child component and its parent.
- ❌ Rewriting fetch / pagination / delete logic outside of `useBaseList`.
- ❌ Using the `any` type.
- ❌ Adding new route files without registering them in `router/index.ts`.
- ❌ Using `setInterval` or `setTimeout` without a paired `clearInterval` / `clearTimeout` inside `onUnmounted`.
- ❌ A module-level singleton promise (e.g. script loaders) that does not reset to `null` inside its `reject` paths — this prevents retries after a transient failure.
- ❌ Attaching `v-else` to a `v-if` that is not the immediately preceding sibling in the same conditional chain.

## Protected Core Files

`useBaseList.ts`, `core/http/request.ts`, `core/http/handlingErrors.ts` — these affect all API calls, token refresh, and error toasts site-wide. Do NOT modify unless the task explicitly requires it. If modified, run `vue-tsc` and manually verify login, token refresh, and list error feedback.

## Naming Conventions

| Item                                            | Rule                                                      | Example                                                     |
| ----------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| Folders                                         | kebab-case                                                | `food-library/`, `workout-log/`, `session/`                 |
| Vue component files                             | PascalCase                                                | `FoodCard.vue`                                              |
| Shared Base components                          | `Base` prefix + PascalCase; template tag matches filename | `BasePageHeader.vue` → `<BasePageHeader>`                   |
| Composables / stores / general TypeScript files | camelCase                                                 | `useFoodList.ts`, `noteReader.ts`, `formatFinanceAmount.ts` |
| Composable exported functions                   | `use<Feature><Action>`                                    | `useFoodList`, `useWorkoutSession`                          |
| API objects                                     | `<feature>API`                                            | `foodItemAPI`                                               |

### Base Component Naming (common pitfall)

Files under `components/Base/` use the **filename as the template tag**, always `BaseXxx`. Old short aliases are forbidden: `PageHeader`→`BasePageHeader`, `AppLogo`→`BaseLogo`, `ListActions`→`BaseListActions`, `CardActions`→`BaseCardActions`, `AppTocList`→`BaseTocList`. Full list in `README.md`.

## Architecture

### Extraction Threshold

- **New composable or component**: always write it inside `features/<name>/` first; only move it up once a **second, different feature** actually needs it. No pre-emptive extraction.
- `src/composables/`: only place things here once used by 2+ **different** features.
- `src/components/Base/`: only place things here once used by 2+ **different** features' templates; `Base*` props control appearance only, business content goes through `<slot />`.
- `src/core/`: pure infrastructure (HTTP, errors, device detection, UI feedback helpers, shared types, utilities) — no business semantics. Intentional exception: app-wide domain enums `UserRole`, `SystemModuleCode`, `ModuleAccessStatus` stay in `core/types.ts` (see known-design §30). Test: `core/` must not import from `stores/`, `features/`, or `config/` (sole exception: type-only `RefreshPayload` from `features/auth/types` in `core/http/request.ts`).
- `src/config/`: app-wide static config that knows the business (site info, module/role labels, navigation menu, shared input precision). Static data + pure functions only; anything with reactive state goes to `composables/`. Constants used by a single feature stay in that feature's `constants/`.
- `src/router/`: route assembly (`index.ts`) plus guard decisions (`navigationGuard.ts`, pure functions that know onboarding redirects and module rules).
- `src/seo/`: app-level SEO sync (`useRouteSeoSync` mounted once in `App.vue`); site name/URL/default copy come from `config/site.ts`.
- `src/offline/`: app-level offline/sync subsystem (`mode/`, `storage/`, `sync/`, `mirror/`). May depend on `stores/`; toward `features/` only type-only imports — features register themselves via their own `offline/registerSync.ts`. Pure browser detection (`useOnlineStatus`, `useMediaQuery`, `useIsPwaStandalone`) lives in `core/device/`.

### Layer Responsibilities

| Layer          | Responsibility                          | What it must NOT do                                                       |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------- |
| `api/index.ts` | HTTP calls only                         | No `ElMessage`, no business logic                                         |
| `composables/` | State + business logic, calls api layer | No direct DOM access                                                      |
| `views/`       | Page assembly only                      | No business logic, no api calls                                           |
| `components/`  | UI presentation — props in, emits out   | No api calls, no `ElMessage` (except form-level sync validation warnings) |

### Feature Folder Structure

Every feature lives under `src/features/<feature-name>/`:

```
<feature-name>/
├── api/index.ts          # HTTP calls only
├── types/index.ts        # All types for this feature
├── composables/use<Feature>.ts
├── components/           # Feature-specific components
├── views/<Feature>View.vue
├── stores/               # optional: Pinia store used only by this feature
└── routes.ts
```

### routes.ts Template

```typescript
import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '<kebab-case>',
    name: '<PascalCase>',
    component: () => import('./views/<Feature>View.vue'),
    meta: {
      title: 'Page title',
      requiresAuth: true,
      requiredModule: SystemModuleCode.XXX,
    },
  },
]
export default routes
```

After creating `routes.ts`, import it in `router/index.ts` under the correct Layout children.

### API Layer Template

```typescript
// api/index.ts — HTTP only, no logic, no ElMessage
import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { CreateXData, UpdateXData, XItem, XQueryParams } from '../types'

export const xItemAPI = {
  list:    (params?: XQueryParams) => request.get<PaginatedData<XItem>>('/v1/x/', { params }),
  getById: (id: number)            => request.get<XItem>(`/v1/x/${id}`),
  create:  (data: CreateXData)     => request.post<XItem>('/v1/x/', data),
  update:  (id: number, data: UpdateXData) => request.patch<XItem>(`/v1/x/${id}`, data),
  delete:  (id: number)            => request.delete<void>(`/v1/x/${id}`),
}
```

### Composable Rules

- List pages must use `useBaseList<T, P>` — never rewrite fetch/pagination/delete logic manually.
- Complex non-list logic: custom composable with `isLoading = ref(false)`.
- `onMounted` belongs inside the composable, not in the view.
- **All exported composable functions must have explicit return types.** Preferred pattern: declare an interface and annotate the function signature:

```typescript
export interface UseXListReturn {
  list: Ref<XItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  fetchData: () => Promise<void>
  handleDelete: (id: number) => Promise<void>
}

export function useXList(): UseXListReturn {
  // …
}
```

```typescript
// composables/useXList.ts
export function useXList() {
  const { list, total, queryParams, fetchData, handleSearch, changePage, handleDelete, isLoading } =
    useBaseList<XItem, XQueryParams>(xItemAPI, {
      page: 1, per_page: 12, keyword: '', sort_by: 'updated_at', order: 'desc',
    })

  onMounted(() => fetchData())

  return { isLoading, list, total, queryParams, fetchData, handleSearch, changePage, handleDelete }
}
```

### RouteMeta

```typescript
meta: {
  requiresAuth?: boolean       // requires login
  requiresGuest?: boolean      // only accessible when logged out (e.g., login page)
  allowedRoles?: UserRole[]    // role-based access (admin etc.)
  requiredModule?: SystemModuleCode  // module activation guard
  requiredModulesAny?: SystemModuleCode[]  // any-of (e.g. analytics)
  requiredModulesAll?: SystemModuleCode[]  // all-of (e.g. diet-log / workout-log)
}
```

- General features → `MainLayout` children
- Admin features → `AdminLayout` children (must include `allowedRoles: [UserRole.ADMIN]`)

### Before Modifying

Before modifying `AutoImport.dirs`, `Components.dirs`, `router/index.ts` children order, `SystemModuleCode`, or module navigation: check `README.md` → "Change Impact".

## Vue Conventions (applies to all `.vue` files)

### Script Block

- Always use `<script setup lang="ts">`.
- Never use Options API or `defineComponent`.

### Props and Emits

```typescript
// Always use generic syntax with explicit types
const props = defineProps<{
  visible: boolean
  data?: MyType | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'submit', data: MyType): void
}>()
```

### Auto-imported (no manual import needed)

- Vue: `ref`, `reactive`, `computed`, `watch`, `onMounted`, `onUnmounted`, `onBeforeUnmount`, `nextTick`
- Router: `useRouter`, `useRoute`
- Stores: `useAuthStore`
- UI: Element Plus components, `ElMessage`, `ElMessageBox`
- Feature composables scanned from `src/composables/` and `src/features/**/composables/`

See `README.md` → "Vite Auto-Imports" for the full list and exceptions.

### Component Tags

- Auto-registered from: `src/components`, `src/features/**/components`, `src/layouts`.
- `components/Base/BaseXxx.vue` → template tag must be `<BaseXxx>` (PascalCase matching filename).
- Do NOT use removed shorthand aliases: `PageHeader`, `ListActions`, `AppLogo`, `AppTocList`, `CardActions` → use their `Base*` equivalents.

### Timer Cleanup

Every `setInterval` / `setTimeout` must have a matching `clearInterval` / `clearTimeout` in `onUnmounted`:

```typescript
let timer: ReturnType<typeof setInterval> | null = null
function start() { timer = setInterval(() => { ... }, 1000) }
onUnmounted(() => { if (timer) clearInterval(timer) })
```

## Date & Time (Asia/Taipei everywhere)

Matches the backend `app/utils/date_utils.py`. All calendar days are **Taipei** days, regardless of the user's device timezone (the user travels but wants Taiwan time).

- Calendar day / "today" / range ends / default record date: `todayTpeYmd()`. Instant → calendar day: `toTpeCalendarDateYmd` / `formatUtcIsoToTpeYmd`.
- Instants (`timestamptz`) travel as UTC ISO; show them in Taipei clock with `formatUtcIsoToTpeHm` / `formatUtcIsoToTpeDateTime`. "Now" clock: `nowTpeHm()`.
- User-entered date + time is Taipei wall-clock: encode with `encodeTpeYmdAndTimeToApiIsoUtc`.
- ❌ Never derive "today" or a clock from the device zone: `new Date().getDate()/getFullYear()`, `toLocale*String()` on instants, `formatDateLocal()` with no argument (it requires a Date and is only for calendar math on dates built from y/m/d, e.g. date-picker values).
- Duration math and timers (`Date.now()` differences) are fine.

## Authentication & HTTP (applies to `auth/`, `core/http/`, `stores/auth*`)

### Strategy: HttpOnly Cookie (no token in JS)

- HTTP singleton `core/http/request.ts`: axios is configured with `withCredentials: true`. Do NOT add `Authorization: Bearer` headers.
- Access and Refresh tokens are managed by the backend as **HttpOnly Cookies** — never store JWT strings in memory or localStorage.

### Pinia Auth Store (`stores/auth.ts`)

- `persist` only persists the `user` object.
- `loginSuccess` and `refreshSuccess` do NOT store JWT strings in memory — consistent with the Cookie strategy.

## Common Bug Patterns

### 1. Duplicate ElMessage across component/parent boundary

A child emitting an event AND showing `ElMessage`, while the parent also shows `ElMessage` on the same event = two toasts for one action.

**Rule:** Only one layer owns feedback per action.

- Child component: emit only, no `ElMessage`.
- Parent composable: show `ElMessage`.

### 2. Singleton script loader must reset on failure

```typescript
// ✅ Correct: reset loadPromise AND remove the failed <script> so the next mount can retry
let loadPromise: Promise<void> | null = null

export function loadScript(): Promise<void> {
  if (loadPromise) return loadPromise
  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SRC}"]`)
    if (existing) {
      // In-flight: wait. Stale/failed (no loading marker): remove then rebuild.
      if (existing.getAttribute('data-load-state') === 'loading') {
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener('error', () => {
          existing.remove()
          loadPromise = null // ← must reset
          reject(new Error('Script load failed'))
        }, { once: true })
        return
      }
      existing.remove()
    }
    const script = document.createElement('script')
    script.src = SRC
    script.setAttribute('data-load-state', 'loading')
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove() // ← must clear DOM; otherwise next call hangs on missed events
      loadPromise = null // ← must reset
      reject(new Error('Script load failed'))
    }
    document.head.appendChild(script)
  })
  return loadPromise
}
```

**Why remove the script?** A failed `<script>` keeps its `error` event in the past. Re-attaching listeners never settles the Promise; SPA remounts hang until a full page reload.

### 3. Always clean up timers on unmount

```typescript
// ✅ Every setInterval / setTimeout needs onUnmounted cleanup
let timer: ReturnType<typeof setInterval> | null = null

function startCountdown() {
  timer = setInterval(() => { ... }, 1000)
}

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
```

### 4. v-else must chain to the immediately preceding v-if / v-else-if

```html
<!-- ❌ Wrong: v-else targets the pagination v-if, NOT the food list v-else-if -->
<div v-else-if="list.length > 0"><!-- list --></div>
<div v-if="list.length > 0 && total > pageSize"><!-- pagination --></div>
<div v-else><!-- BUG: renders even when list has items --></div>

<!-- ✅ Correct: give the empty state its own explicit condition -->
<div v-if="!isLoading && list.length === 0"><!-- empty state --></div>
<div v-if="list.length > 0 && total > pageSize"><!-- pagination --></div>
```

### 5. Third-party integrations with API calls belong in composables

If a third-party library (Vditor, map SDK, chart lib…) requires an async callback that calls the API layer, extract it into a composable. Never call `api.*` or `ElMessage` directly inside a component's `<script setup>`.

```typescript
// ✅ Correct: composable owns API call and feedback
export function useNoteUpload() {
  const uploadImage = async (file: File) => {
    try {
      const res = await fileAPI.upload(file, 'note')
      if (res.result && res.data) {
        ElMessage.success('Upload successful')
        return { markdown: `![${file.name}](${res.data.url})\n`, error: null }
      }
      ElMessage.error(res.message || 'Upload failed')
      return { markdown: null, error: res.message || 'Upload failed' }
    } catch {
      ElMessage.error('Unexpected upload error')
      return { markdown: null, error: 'Unexpected upload error' }
    }
  }
  return { uploadImage }
}

// ✅ Component: use composable, no api/ElMessage imports
const { uploadImage } = useNoteUpload()
```
