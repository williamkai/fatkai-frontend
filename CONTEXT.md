# Domain Language

A Vue 3 frontend for personal health and life tracking. Users record nutrition,
fitness, body measurements, finance, and notes through feature modules, then view
analytical summaries on dashboards.

## Ubiquitous Language

### Data Layer

**Food Item**

A food record in the Food Library containing a name, serving size, and complete
nutrition data such as calories, protein, fat, and carbohydrates. It can be a
public Wiki root, including items created manually by users and collaboratively
editable by authenticated users, or a private fork created automatically when a
Diet Log references a public source.

Avoid: food, food entry, nutrient item.

**Exercise**

An exercise record in the Exercise Library containing a name, target muscle
groups, and exercise type. It can be a public Wiki root, including items created
manually by users and collaboratively editable by authenticated users, or a
private fork created automatically when a Workout Log references a public source.

Avoid: workout, workout item, training item.

**Food Library**

The collection of Food Items available across the application: public Wiki roots
visible to everyone and private forks visible only to their owner. Private forks
are created through log references, not through a direct "create private" form.

Avoid: food database, nutrition library.

**Exercise Library**

The collection of Exercises available across the application: public Wiki roots
and private forks with the same ownership semantics as the Food Library.

Avoid: exercise database, workout library.

**Diet Log**

A day-based nutrition intake record. Each daily log is a dashboard aggregating
calories and nutrients from all meals on that date. Users select Food Items in a
Basket, confirm serving quantities, and submit multiple records in one operation.

Avoid: meal log, food log.

**Basket**

The temporary selection area for a Diet Log. Users add Food Items, confirm their
serving quantities, and submit them to the Diet Log as a batch. It behaves like a
shopping cart but is not persistent data.

Avoid: cart, staging area.

**Workout Log**

A record of one training session, including its date and Exercises. History can
be viewed by week, month, or a custom date range.

Avoid: exercise log, training record.

**Body Metric**

A dated body-measurement record containing weight, height, and body-fat
percentage. The backend derives BMR, TDEE, and target calories.

Avoid: weight record, body indicator, health metric.

### Offline & Local Storage

**Cloud-Synced Module**

A Module whose data is always eventually written to the backend; the server is
the authoritative source of truth. The device keeps a Local Mirror for offline
read/write, reconciled with the server once connectivity returns. Body Metric is
a Cloud-Synced Module.

Avoid: synced module, online module.

**Local-Only Module**

A Module operating with device-only data; the device holds the only copy.
Finance supports this mode when module access is absent or sync is disabled on
an installed PWA. Enabling sync requires module access and pushes existing local
data to the server. Export/import backup remains a separate planned capability.
Switching devices does not transfer Local-Only data.

Avoid: local module, private module (Note already uses "private" for a different
visibility concept).

**Local Mirror**

The on-device IndexedDB copy of a Cloud-Synced Module's records, kept eventually
consistent with the server. Unlike a v0-style pending queue, every record the
device has ever seen or created gets a row here — not only unsynced ones.

Avoid: local cache, offline store.

**Sync State**

The per-record `syncStatus` on a Local Mirror row: `synced`, pending operations
(`pending_create`, `pending_update`, `pending_delete`), or `conflict`/`blocked`
requiring user action. Features use the applicable subset. Synced rows remain in
the mirror; the early design's `dirty` flag is not an implementation field.

Avoid: draft status (the v0 pilot's narrower, since-superseded term).

**Note**

A user's text note containing a title, body, tags, and a `private` or `public`
visibility setting.

Avoid: memo.

### Access Control

**Module**

An application capability that must be approved before use. It corresponds to a
`SystemModuleCode` value such as `DIET_LOG` or `BODY_METRIC`. A user's module
status is `pending`, `active`, `rejected`, or `revoked`; only `active` permits
access to the corresponding route.

Avoid: feature or permission when discussing access control.

**Role**

A user identity category. The current roles are `user` and `admin`; administrators
can access the AdminLayout backend interface.

Avoid: permission. A role and Module access are separate concepts.

### Frontend Architecture

**Feature**

A capability boundary under `src/features/` that owns its `api/`, `composables/`,
`components/`, `views/`, `routes.ts`, and `types/`.

Avoid: Module, because that term is reserved for access control, or page.

**Base Component**

A presentation-only shell under `src/components/Base/`, such as `BaseCard` or
`BaseFormDialog`. It accepts visual-control props and receives all business
content through slots. Move a component here only after templates in at least two
different Features use it.

Avoid: shared component, global component.

## Example Conversation

> **Developer:** I want to add a "frequently used foods" shortcut to Diet Log.
> Where should it live?
>
> **Domain expert:** Does the data still come from the Food Library?
>
> **Developer:** Yes. It only sorts recently used Food Items first so users can
> quickly add them to the Basket.
>
> **Domain expert:** Does any Feature other than Diet Log need this behavior?
>
> **Developer:** Not currently. Workout Log will not need it.
>
> **Domain expert:** Then keep it in `features/diet-log/composables/`. Do not move
> it to `src/composables/` until a second Feature has a real use for it.
