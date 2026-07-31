# Local Mirror Sync Design — Cloud-Synced Modules (BodyMetricLog)

> Traditional Chinese working notes for this same design session: `docs/local-mirror-sync-design.zh-TW.md` — includes a worked example (DietLog + FoodItem fork sync) not repeated here.

**Status:** Architecture decisions finalized in a design session (frontend, cross-checked against the `fatkai-api` backend source on 2026-07-31). Not yet implemented. This doc supersedes the read-model and local-retention assumptions in `docs/pwa-offline-sync-pilot.md` (the v0 pilot) — see "Relationship to the v0 Pilot" at the bottom before touching either doc again.

## Why This Exists

The v0 pilot shipped a local drafts table that only ever holds records still pending push — once a record syncs successfully, it's purged from local storage and reads fall back to hitting the API again. Testing on a real device surfaced two problems with that:

1. **No offline browsing of already-synced history.** Only records created *while offline* ever touch local storage; anything synced (including everything created while online) has zero local presence.
2. **No cross-device story.** There was never a design for "this device has none of my history yet" beyond the narrow push-queue case.

This doc redesigns local storage for Cloud-Synced Modules so the device keeps a durable, permanent local copy — a **Local Mirror** — while the server stays authoritative. See `CONTEXT.md` → "Offline & Local Storage" for the canonical terms used below (`Cloud-Synced Module`, `Local-Only Module`, `Local Mirror`, `Sync State`).

## Scope

**In scope:** the Local Mirror pattern for Cloud-Synced Modules, designed against BodyMetricLog as the concrete case.

**Explicitly out of scope for this doc** (deferred, not designed here — don't solve these while implementing this):

- **Local-Only Module** design (candidate: a Finance privacy mode where data never reaches the server unless the user separately requests a backup permission). This has its own hard problem — a device with no Local Mirror data for a Local-Only Module must clearly tell the user "this data lives on your other device, not here," not show an empty/broken-looking screen. Needs its own design session when a real module needs it.
- Rolling this pattern out to other Cloud-Synced Modules (Note, WorkoutLog, DietLog, Finance). Same shape applies once each is worth designing individually.
- Optimistic-lock / merge UI for update conflicts (v1 uses last-write-wins — see below).
- Local Mirror storage cap or eviction policy (v1 keeps full history forever — see below).
- Pull sync trigger cadence (on every app open? after reconnect? periodic background timer?).
- Migrating the already-shipped v0 code (`useBodyMetricSync.ts`, `draftsRepository.ts`, the `body_metric_drafts` table) onto the new Local Mirror table.

## Architecture Decisions

| Decision | Chosen | Why not the alternative |
|---|---|---|
| Sync model | **Local Mirror** — server is always authoritative; device keeps an eventually-consistent full copy. | Rejected true local-first/CRDT: this app's backend is a normal REST API, not built for peer-to-peer merge; CRDT-style conflict-free replication is a different order of engineering effort with no real payoff for a single-owner personal-data app. |
| Module sync strategy | Declared per **Module** (Cloud-Synced vs Local-Only), not per record and not a user toggle on individual entries. | A per-record choice creates cross-device inconsistency with no clean UX; per-module matches the existing `SystemModuleCode` mental model already in the app. |
| Read model | **Local-first reads** — the UI always reads the Local Mirror; Pull sync updates the mirror in the background. | Rejected "API-primary, mirror as fallback": that only makes already-*viewed* ranges available offline, not real offline browsing — doesn't solve the actual problem. |
| Which devices get a Local Mirror | Only devices detected as an **installed PWA** (`display-mode: standalone`), plus a manual override setting. Regular browser tabs keep today's API-primary behavior. | A random desktop browser tab isn't a persistent "device" a user thinks of as holding their data, and doesn't need the storage/pull-sync overhead. The v0 pilot's cheap offline-write fallback (queue on connection failure) stays universal regardless of this — it's low-cost and helps everywhere. |
| Local Mirror retention | **Full history, kept forever.** No time-window, no eviction in v1. | Chosen deliberately over a 90-day-style window despite the storage-growth downside, because the user wants complete offline history. Revisit only if a module's data volume (e.g., future DietLog) makes this a real problem — don't pre-optimize now. |
| Pull sync cursor | **`updated_at`** timestamp. | A dedicated global version counter (option considered) avoids clock-skew edge cases but requires the backend to maintain a sequence generator; unnecessary for this app's scale. `updated_at` already exists and is DB-maintained (see Backend Reality Check). |
| Delete sync | **Soft delete** (`deleted_at`), included in pull sync results so devices learn about deletions that happened elsewhere. | A hard `DELETE` leaves no `updated_at` for the cursor to catch, so devices that were offline when the deletion happened would keep a zombie row forever with no way to learn otherwise. |
| Update conflict | **Last-write-wins.** No optimistic-lock check on PATCH. | Real two-device simultaneous edits of the same personal health record are rare; optimistic locking needs backend changes and a conflict-resolution UI for a case that's low-frequency and low-stakes here. Revisit if it turns out to bite in practice. |
| Local Mirror row identity | **`client_uuid`** as the Dexie primary key for every row, uniformly (not "id if pushed, uuid if not"). `id: number | null` stays a normal column, `null` until the first successful push. | A mixed identity scheme (id for synced rows, uuid for pending ones) is exactly what made the v0 pilot's list-merging logic convoluted (see `mergedItems` dedup-by-serverId in `useBodyMetricPage.ts`). A single stable key removes that branching everywhere. String-key performance at this app's local (IndexedDB, low thousands of rows) scale is not a real cost — that concern applies to large-scale relational indexes, not a personal device's local table. |
| Pull sync endpoint shape (initial catch-up vs. routine incremental) | **One paginated endpoint per module, called in a loop until exhausted.** No separate "first sync" API, no server-side "too much data, use a different endpoint" signaling. | Each Cloud-Synced Module already has its own API surface (`/v1/body-metrics/`, future `/v1/diet-logs/`, …), so per-module separation already falls out of the existing architecture — nothing extra to design there. Within one module, reuse the exact pagination pattern this codebase already has (`src/core/utils/paginatedFetch.ts`'s `fetchPaginatedRange`, already used by `useBodyMetric.ts`'s history fetch). A uniform "page through until the last page is short" loop handles a 10,000-row first-time catch-up and a 0-row routine check identically — treating "initial sync" as a special case would be extra complexity for no benefit. |
| Pull sync execution | **Background, non-blocking, progressive.** Each page gets written into the Local Mirror as it arrives; the UI (reading the mirror reactively per the read-model decision above) fills in progressively rather than blocking on a spinner until the entire catch-up finishes. | Blocking the UI on a full catch-up defeats the point of local-first reads for a new/returning device with a lot of ground to cover. |

## Backend Reality Check (`fatkai-api`, read 2026-07-31)

Before assuming what needs backend work, the actual model code was read. All of the following **already exists today, no migration needed**:

```python
# app/features/health/models/body_metric_log.py
class BodyMetricLog(Base, TimestampMixin, SoftDeleteMixin, SyncUUIDMixin):
```

- `TimestampMixin` (`app/database/base.py`) — `created_at`/`updated_at`, DB-level `onupdate=func.now()`. This is exactly the pull-sync cursor field decided above.
- `SoftDeleteMixin` — `deleted_at`, `soft_delete()`, `is_deleted`. `BodyMetricService.delete_log()` already calls `soft_delete()`, not a hard delete. Every existing repository query already calls `_filter_not_deleted()`.
- `SyncUUIDMixin` — `client_uuid: UUID`, `nullable=False, unique=True, index=True`. Pre-existing rows were backfilled. `BodyMetricCreate.client_uuid` already defaults to a server-generated `uuid4()` when the client omits it — meaning **every row already has one today**, including ones created through the online path that never sends this field.
- The same three mixins are applied to **Finance** (account/transaction/category/budget/goal), **DietLog**, **Note**, **Exercise**, **WorkoutSet**, **WorkoutSession**, and **FoodItem** — this was clearly built anticipating this exact pattern app-wide, not as a BodyMetricLog one-off.

**What's actually missing** (the real backend work, much smaller than initially assumed):

1. `BodyMetricRead` (the API response schema, `app/features/health/schemas/body_metric_schema.py`) does not expose `client_uuid`, `created_at`, `updated_at`, or `deleted_at`. Add them — the columns already exist.
2. No incremental "what changed since X" endpoint exists anywhere in the backend. This needs a new repository method that, unlike every existing query, must **not** call `_filter_not_deleted()` — it needs to return recently soft-deleted rows too (filtered by `updated_at > cursor`, ordered by `updated_at` with a tiebreaker for stable pagination, paginated).

## Frontend Shape (high level — not an implementation plan)

- One Local Mirror Dexie table per Cloud-Synced Module, primary key `client_uuid`. Row shape mirrors the module's item type plus: `id: number | null`, `syncState: 'synced' | 'dirty'`, a pending-delete marker.
- This table **replaces** v0's `body_metric_drafts` (pending-only queue) — one unified table instead of a separate queue that gets purged on success.
- Read path: the module's list/detail composables read the Local Mirror reactively. A separate pull-sync routine keeps the mirror fresh in the background; the UI never branches on online/offline for reads.
- Write path: unchanged in spirit from v0 — write locally first (`syncState: 'dirty'`), push immediately if online, otherwise push on reconnect. v0's push-queue mechanics (client_uuid idempotent create, 403/409 handling, sync toggle, connection-failure fallback) are expected to be reused, not rebuilt.
- Local Mirror + Pull sync only run on devices where `window.matchMedia('(display-mode: standalone)')` (or equivalent) detects an installed PWA, with a manual override setting for cases detection gets wrong.

## Relationship to `docs/pwa-offline-sync-pilot.md`

The v0 pilot's push-queue building blocks remain valid and are expected to carry forward: client_uuid idempotent create, 403 permission-blocked handling, the sync-toggle store, `useOnlineStatus`, and the connection-failure-fallback added after testing. Two things v0 got wrong, found through real device testing, that this doc corrects:

- v0 initially conflated the sync toggle with the online/offline path decision (toggling sync off while genuinely online still hit the API). Already fixed in code — see `shouldUseOnlinePath` in `useBodyMetricSync.ts` — and unaffected by this doc.
- v0 treated "delete the local row once synced" as a safe simplification. It isn't, once offline *reading* of already-synced history matters. This doc's permanent Local Mirror replaces that assumption.
