# PWA Offline Sync Pilot: BodyMetricLog (v0)

**Status:** Design agreed with the backend (fatkai-api) session. Backend side is done (idempotent create-by-`client_uuid` for `BodyMetricLog`, tests passing). Frontend side (local drafts store, profile-snapshot cache, sync toggle, push queue, offline BMR/TDEE calc) is implemented — see "Frontend Implementation Notes" below for the decisions made during that work. This doc is the handoff artifact — read this instead of trying to reconstruct the reasoning from scratch.

**Backend counterpart:** `fatkai-api` repo, `docs/adr/0006-pwa-offline-sync-pilot-body-metric.md` and `docs/decisions/known-design-decisions.md` §17. There is no planned native Android client; this PWA is the only offline client under design.

## Why BodyMetricLog, and Why This Scope

BodyMetricLog was chosen as the first pilot because it has no Fork/snapshot relation (unlike Exercise/FoodItem/DietLog) and no file upload (unlike Note) — it's the smallest self-contained entity to validate the local-storage + push-sync + permission-gating pattern before repeating it for other modules.

**v0 explicitly does NOT include:**

- Pull sync (downloading history from server to local DB). None. Do not build this now.
- Editing UserProfile offline / syncing UserProfile writes. UserProfile is read-only cache in this pilot, nothing more.
- Automatic conflict merge. A same-day duplicate from two offline devices is surfaced to the user as a conflict, not auto-resolved.
- A new sync-specific endpoint. v0 reuses the existing `POST /PATCH /DELETE /v1/body-metrics` routes as-is.
- Any change to the Exercise/FoodItem offline-fork problem (a separate, harder question for a later Workout/DietLog pilot).

Resist the urge to expand scope while implementing this. If a real need surfaces, write it down and finish v0 first.

## Two Independent Code Paths, No In-Between

The design collapsed several confusing "modes" into two paths that never talk to each other:

- **Online path (unchanged):** calling the existing `POST/PATCH/DELETE /v1/body-metrics` directly while connected behaves exactly as it does today — including the server's own history-inheritance logic (fills in missing height/activity_level from the user's last record, computed server-side). Do not touch this path at all.
- **Offline path (new):** when there is no network at the moment of saving, write to the local draft table instead of calling the API. Because there is no pull sync, the local device cannot look up the user's past records, so **height and activity_level become required fields on the offline form** (not optional) — the app cannot silently inherit them like the online path does. Compute `bmr`/`tdee`/`target_calories` locally with the formula below, using the cached profile snapshot. Once network returns and the draft is pushed through the existing `POST` endpoint with all fields present, the server's inheritance logic is never triggered, so both sides naturally agree.

There is no "check online first, then decide" branching per save — a given save action is either online (today's behavior) or offline (the new local path), decided once at the moment the user submits the form.

## Local Data: Three Separate Local Stores, Not One

Do not conflate these — they have different lifecycles and different sync semantics.

### 1. `body_metric_drafts` (writable, queued for push)

| Field                                                        | Notes                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clientUuid`                                                 | Generated locally at creation. Immutable. This is the record's identity until it has a `serverId`.                                                                                                                                                                            |
| `recordDate`, `weight`, `height`, `bodyFat`, `activityLevel` | Mirrors `BodyMetricCreate`. `height`/`activityLevel` are required when created offline (see above), optional when created online (server can inherit).                                                                                                                        |
| `bmr`, `tdee`, `targetCalories`                              | Nullable. Locally computed immediately if offline (see formula below) so the user sees real numbers right away; overwritten by the server's authoritative values once the push succeeds. Left `null` if online (the server response fills them in on success, same as today). |
| `serverId`                                                   | `null` until the first successful push confirms it. Required afterward, because `PATCH/DELETE /v1/body-metrics/{log_id}` is keyed by the integer id, not `clientUuid`.                                                                                                        |
| `syncStatus`                                                 | `pending_create` \| `pending_update` \| `pending_delete` \| `synced` \| `conflict`.                                                                                                                                                                                           |

An edit or delete on a record with no `serverId` yet just mutates or drops the local queued create directly — never call the API for it, there is nothing on the server to target.

### 2. `profile_snapshot` (read-only cache, not part of the sync queue)

Exactly 4 fields: `gender`, `birthday`, `goalType`, `calorieOffset`. Refresh this whenever `GET /v1/users/me` succeeds (the app almost certainly already calls this for session bootstrap — just also write these 4 fields from `response.profile` into local storage each time it succeeds). This is a plain cache, not a queue: last-known-good value is used offline, no conflict concept applies here, never pushed anywhere.

### 3. Module sync toggles (pure local UI preference, no backend involved)

A local, per-module boolean, e.g. `{ bodyMetric: true, note: false }`. This is a personal PWA setting — it decides whether the app _attempts_ a push at all. It has nothing to do with server authorization and is never sent to the backend.

## Offline BMR/TDEE Formula (Port Exactly, Do Not Approximate)

Ported from `fatkai-api/app/features/health/services/body_metric_service.py`. If insufficient data is available (missing `gender`, `birthday`, `height`, `activityLevel`, or `weight`), leave `bmr`/`tdee`/`targetCalories` as `null` — this is the server's existing designed behavior (all three fields are nullable), not an error case to handle specially.

```
age = floor(years between birthday and recordDate)
bmr = 10 * weight + 6.25 * height - 5 * age + 5          // gender === 'M'
    = 10 * weight + 6.25 * height - 5 * age - 161        // otherwise (documented fallback, no non-binary formula exists)

activityMultiplier =
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9

tdee = round(bmr, 2) * activityMultiplier, rounded to 2 decimal places
targetCalories = round(max(tdee + calorieOffset, bmr), 0)
```

Round `weight`/`height`/`bodyFat` inputs to 2 decimal places before computing, same as the backend does.

## Permission Gating (Reuses the Existing Module System — Nothing New to Build)

`POST/PATCH/DELETE /v1/body-metrics` are already gated server-side by `require_module(BODY_METRIC)`. No new permission mechanism is needed:

- The local sync toggle (above) decides whether the app _tries_ to push.
- The existing `active_modules` check (already used today to show/hide the BodyMetric nav item) decides whether the server _allows_ it.
- If a push call returns 403, treat it as **permission-blocked**, not a transient network error: stop retrying that record, surface "需要先申請 BODY_METRIC 模組" to the user, and keep operating locally. Retrying a 403 in a loop is a bug.

## Push Flow

| Local state                                               | Action | Endpoint                             | Notes                                                                                                           |
| --------------------------------------------------------- | ------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `pending_create`                                          | Create | `POST /v1/body-metrics`              | Idempotent by `client_uuid` (backend fix landed, see below) — safe to retry after an uncertain network failure. |
| `pending_update`                                          | Update | `PATCH /v1/body-metrics/{serverId}`  | 404 means another device already deleted it; drop locally, do not resurrect.                                    |
| `pending_delete`                                          | Delete | `DELETE /v1/body-metrics/{serverId}` | 404 is treated as success (already gone).                                                                       |
| Server responds 409 (`ConflictError`, same-day duplicate) | —      | —                                    | Surface "此日期已有紀錄" to the user for manual resolution. Do not auto-merge.                                  |

### Backend dependency — done

`BodyMetricService._create_log_uncommitted` now supports idempotent create-by-`client_uuid` (landed in fatkai-api, tracked in `known-design-decisions.md` §17 and ADR-0006, covered by its unit/integration/API test suites with no regressions). Resending the same `client_uuid` after an uncertain network failure returns the existing record instead of erroring. It is safe to wire automatic retry-on-uncertain-failure in the push queue for `pending_create`.

## Frontend Implementation Notes

Decisions made while building the v0 frontend (not present in the original design session) that the next pilot (Note/WorkoutSession/DietLog) should follow or reconsider deliberately, not by accident.

- **IndexedDB wrapper: Dexie, not `idb` or a hand-rolled wrapper.** Dexie's typed `db.table.where(...)` queries and built-in versioned `db.version(n).stores({...})` schema migration were judged more maintainable than a plain Promise-ified `idb` wrapper once a second/third table gets added by later pilots. Single shared Dexie instance lives in `src/offline/storage/db.ts` — it centrally declares every table's schema (including each feature's own store name/indexes), because Dexie's version-migration model expects one place to own the full schema history. A later pilot adds its table by bumping `.version(n+1).stores({...})` in that same file, importing its row type with `import type` only (the one deliberate core→feature exception, zero runtime coupling).
- **Sync toggle lives in `src/stores/syncSettings.ts` (Pinia + `pinia-plugin-persistedstate`), not inside `features/body-metric/`.** It's an app-level, cross-module device preference (`{ [SystemModuleCode]: boolean }`), not a body-metric-specific concern — later pilots read/write the same store, just add their own `SystemModuleCode` key. It stays 100% local/localStorage; it is never sent to the backend. Permission is already server-authoritative via the existing `require_module` 403 gate.
- **Corrected toggle semantics (superseding an earlier draft of this note): the toggle gates the online/offline _save path decision itself_, not just the background push queue.** The first implementation only used `navigator.onLine` to decide online vs. offline at submit time, so turning the toggle off while the device was actually online did nothing — creates/edits/deletes still hit the API directly, which is not what "sync off" should mean to a user (confirmed by hands-on testing: toggle off + online network still called the API). The save-path decision is now `isOnline && isSyncEnabled` (`shouldUseOnlinePath` in `useBodyMetricSync`) — toggle off is treated exactly like being offline: writes go to the local drafts table and only get pushed once the toggle is back on (or the device is actually online again). This also meant editing/deleting a record that already exists on the server (created via the normal online path, so it has no local draft row) needed a new offline path — see `queueUpdateForExisting`/`queueDeleteForExisting` in `draftsRepository.ts`, which wrap an existing `serverId` in a fresh draft row instead of assuming a draft already exists. The merged history list dedupes by `serverId` so a record with a pending wrapper draft doesn't also show its stale server-fetched copy.
- **Synced drafts are deleted from the local drafts table, not kept around with `syncStatus: 'synced'`.** Once a push succeeds the record is indistinguishable from any other server record and is fetched normally through the existing list/`get_latest` endpoints. Keeping a redundant local copy would require de-duplicating it against the server list in the UI layer for no benefit.
- **`blocked` was added as a `syncStatus` value beyond the four implied by this doc** (`pending_create`/`pending_update`/`pending_delete`/`conflict`), to represent "403 permission-blocked, stop auto-retrying" as a first-class terminal state with its own UI (badge + manual "retry" action) rather than overloading `conflict`.
- **Known limitation, intentionally out of v0 scope:** logging out does not clear locally-cached profile snapshot or pending drafts. On a single-account personal device this is harmless; on a shared device with multiple accounts, a previous user's cached profile fields and any unsynced drafts remain in IndexedDB after logout. Revisit only if a real multi-account-on-one-device need surfaces — do not build it speculatively.

## Sequencing After This Pilot

Once create/update/delete for BodyMetricLog round-trips end-to-end (including the permission-blocked and same-day-conflict paths), the same three-store pattern (drafts + read cache + local toggle) and gating flow gets repeated for Note, then WorkoutSession/WorkoutSet and DietLog (which additionally require deciding the Exercise/FoodItem offline-fork question — not solved here), then Finance.
