# williamkai-vue-frontend

個人健康與生活追蹤的 Vue 3 前端應用。使用者透過各功能模組記錄飲食、健身、身體數據、財務與筆記，並在儀表板上查看分析摘要。

## 語言

### 資料層

**Food Item（食物項目）**：
食物庫中的一筆食物紀錄，包含名稱、每份份量與完整營養素（卡路里、蛋白質、脂肪、碳水等）。可為公開 Wiki root（含使用者手動新增；登入者可協作編輯）或私人 fork（Diet Log 引用公開來源時由系統自動產生）。
_避免_：食物、食品項目、nutrient item

**Exercise（動作）**：
動作庫中的一筆運動動作紀錄，包含名稱、目標肌群與動作類型。可為公開 Wiki root（含使用者手動新增；登入者可協作編輯）或私人 fork（Workout Log 引用公開來源時由系統自動產生）。
_避免_：運動、workout item、訓練項目

**Food Library（食物庫）**：
全站可用的 Food Item 集合：公開 Wiki root（所有人可見、可協作）與私人 fork（僅本人可見；由紀錄引用產生，非表單直接「新增私人」）。
_避免_：食物資料庫、nutrition library

**Exercise Library（動作庫）**：
全站可用的 Exercise 集合：公開 Wiki root 與私人 fork（語意同食物庫）。
_避免_：運動資料庫、workout library

**Diet Log（飲食日誌）**：
以「日」為單位的飲食攝取記錄。每日的日誌是一個儀表板，匯總該日所有餐次的總熱量與營養素。使用者透過 Basket 批次選取 Food Item 後，一次送出新增多筆記錄。
_避免_：飲食記錄、meal log、food log

**Basket（購物車）**：
Diet Log 的暫存選取區。使用者先將 Food Item 加入 Basket，確認份量後再批次送出至 Diet Log。類似購物車的暫存邏輯，不是持久化資料。
_避免_：購物車、cart、staging

**Workout Log（訓練日誌）**：
一次健身訓練的記錄，包含日期與使用到的 Exercise。以週、月或自訂區間查看歷史。
_避免_：健身記錄、exercise log、訓練記錄

**Body Metric（身體數據）**：
以日期為單位的身體測量記錄，包含體重、身高、體脂率，並由後端推算 BMR、TDEE 與目標卡路里。
_避免_：體重記錄、身體指標、health metric

**Note（筆記）**：
使用者的文字筆記，含標題、內文、標籤，以及 `private`/`public` 的可見性設定。
_避免_：記事、memo

### 存取控制

**Module（功能模組）**：
需要申請開通才能使用的功能區塊，對應 `SystemModuleCode` 列舉值（如 `DIET_LOG`、`BODY_METRIC`）。使用者的模組狀態為 `pending`、`active`、`rejected` 或 `revoked` 之一。未 active 的使用者不能存取對應路由。
_避免_：功能、feature（在存取控制語境下）、permission

**Role（角色）**：
使用者身份，目前只有 `user` 與 `admin` 兩種。`admin` 可存取後台（AdminLayout）。
_避免_：權限、permission（角色與模組存取是兩件事）

### 前端架構

**Feature（功能目錄）**：
`src/features/` 下的一個功能邊界目錄，擁有自己的 `api/`、`composables/`、`components/`、`views/`、`routes.ts` 與 `types/`。
_避免_：模組（module 已被存取控制佔用）、頁面

**Base Component（Base 元件）**：
`src/components/Base/` 下的純 UI 外殼元件（如 `BaseCard`、`BaseFormDialog`）。只接受控制外觀的 props，業務內容全部走 `<slot />`。被 2 個以上不同 Feature 的模板使用時才放這裡。
_避免_：共用元件、global component

## 範例對話

> **開發者**：我要在 Diet Log 加一個「常用食物」快速新增功能，這個要放哪裡？
>
> **領域專家**：「常用食物」的資料還是來自 Food Library 嗎？
>
> **開發者**：對，只是把最近使用的 Food Item 排在前面，讓使用者快速選取加入 Basket。
>
> **領域專家**：那這個邏輯只有 Diet Log 在用嗎？
>
> **開發者**：目前只有 Diet Log 用，以後 Workout Log 不需要。
>
> **領域專家**：那就放在 `features/diet-log/composables/` 裡，不要抽到 `src/composables/`。等第二個 Feature 真的需要時再搬。
