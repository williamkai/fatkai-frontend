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

### Food Recommendation

Terms shared with the backend (`fatkai-api` `CONTEXT.md`); reuse these names and do
not invent synonyms.

**Food Recommendation**

查詢「哪些 Food Items 的搭配能落在這些 Nutrient Ranges」的無狀態、唯讀請求，需要連線。推薦查詢本身不寫入 Diet Log；使用者可將結果加入 Selection，再明確確認記錄，由另一個寫入操作建立 Diet Log。

Avoid: meal plan, suggestion.

**Nutrient Range**

An optional lower and/or upper bound, in absolute units, on one nutrient of a whole
Recommendation Bundle. A nutrient without a range is unconstrained.

Avoid: target, tolerance (those describe how the range was derived, not the range).

**Range Mode**

How the UI pre-fills one nutrient's Nutrient Range from the day's remaining amount:
`達標` (both bounds around the remaining amount), `不超過` (upper bound only), or
`不限制` (no range). The user can still edit the resulting bounds.

Avoid: goal type, tolerance mode.

**Bundle Template**

An ordered list of up to three Slots describing the shape of one Recommendation
Bundle, such as one item or a staple plus a beverage. A Slot may carry a Food
Category filter.

Avoid: meal structure, role.

**Recommendation Bundle**

One combination of Food Items, one per Slot, whose summed Package Nutrition
satisfies every Nutrient Range.

**Recommendation Pool**

The candidates returned beside the Bundles, grouped by Slot, for the user to combine
freely. A Pool item need not satisfy any range by itself.

**Recommendation Blocklist**

The user's own list of Public Food Items that Food Recommendation never returns to
them, such as a chilled raw egg nobody treats as a convenience-store meal. The user
marks foods "不再推薦這個" on recommendation cards and submits all marks in one batch,
and manages the list on its own page (`/food-recommendation/blocklist`) where entries
can also be removed one by one or in a batch. Foods can also be searched and added directly
on a second page (`/food-recommendation/blocklist/add`). Leaving the recommendation drawer
for the blocklist page asks for confirmation when picks or marks would be lost. It only affects recommendation, never
food search or Diet Log.

Avoid: blacklist, hidden food.

**Purchase Quantity**

How many packages of one Food Item a Recommendation Bundle item asks the user to buy
(`quantity` on the food card, default 1). The backend suggests more than one package
only when single packages cannot fill the requested number of Bundles. A card's
Package Nutrition stays that of one package; the Bundle totals already count every
purchased package. A Selection starts from this quantity.

**Package Nutrition**

A Food Item's nutrition for the whole purchasable package (per-serving nutrition ×
`total_servings`). Recommendations always speak in Package Nutrition.

Avoid: per-serving nutrition (when speaking of a recommendation).

**Selection**

使用者在 Food Recommendation 頁面暫選的 Food Items 與各自的包數，頁面即時計算 Package Nutrition 並對照 Nutrient Ranges。Selection 只保存在當前頁面，與 Diet Log 的 Basket 分開；明確確認記錄後，所選項目可建立為指定日期及餐別的 Diet Log，成功才清空，失敗保留以供重試。

Avoid: cart (and do not call it Basket, which belongs to Diet Log).

**Recommendation Preference**

The user's saved defaults for Food Recommendation: Range Mode tolerances and default
filters (allergen, Category, Vendor exclusions). Written only when the user
explicitly saves; one-off adjustments on the page are never persisted. Stored in the
user's backend preferences.

Avoid: last-used settings (nothing is remembered automatically).

### Restaurant Ordering

Mirrors the backend `fatkai-api` `CONTEXT.md` section "Restaurant Ordering" (canonical; reuse these
names and do not invent synonyms). First version only: the logged-in User orders and pays for
themselves, pickup only.

**Menu Item**

餐廳自己定義並販售的一道餐點；每份價格（整數元）與營養素（熱量、蛋白質、脂肪、碳水、鈉）由餐廳自行核算保存，不由 Food Item 換算。停用只擋之後加入訂購餐次。

Avoid: Food Item、食材組成。

**訂購餐次**

餐廳在指定日期提供的一餐（如某日午餐）；顧客依此選菜單、看可用份數，也是自動 Diet Log 餐別的來源。

Avoid: Delivery Slot、精確取餐時間。

**餐次備料量**

某訂購餐次某道菜的可售份數；午餐與晚餐分開計量。可用量 = 備料量 − 已售 − 有效 Reservation。

**餐次收單截止／可取餐區間**

收單截止是該餐次最晚付款完成時間；可取餐區間是公布給顧客的自取時間範圍。兩者不同。

**Reservation**

加入購物車成功即暫時占住份數，移除或到期時釋放；不代表已付款。整台購物車共用一個倒數，增刪不重設。

Avoid: 已售份數。

**Order／Payment／Refund**

Order 是同一日期、同一訂購餐次的一次結帳；Payment 是一次金流付款嘗試，一張 Order 可有多筆，只有一筆使 Order 成立；Refund 對應一筆 Payment，第一版只有整單全額。

Avoid: Transaction（那是 Finance 的資金異動）、購物車（指 Order 時）。

**Fulfillment Status**

已付款 Order 的出餐進度 `preparing → ready → completed`，與付款／退款狀態分開。

**無法供餐取消**

餐廳因意外無法供應已付款餐點時，單方面取消受影響的 Order 並全額退款。

Avoid: 顧客取消。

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
