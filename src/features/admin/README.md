# 🚀 Feature 模組模板 (Feature Module Template)

這是 **Kai Studio** 的標準功能模組模板。當你打算開發一個獨立的新功能（例如：飲食紀錄、重量訓練、筆記系統）時，請遵循此規範進行擴充。

---

## 🛠️ 快速開始 (Quick Start)

### 1. 複製模板

在專案根目錄或 `src/features` 目錄下執行：

```bash
cp -r src/features/_template src/features/[你的功能名稱]
```

### 2. 全域取代關鍵字

使用 VS Code 的「在資料夾中取代」功能 (`Ctrl + Shift + H`)，將搜尋範圍限制在新建的資料夾內：

- 將 **`Template`** 取代為 **`YourFeature`** (大駝峰，例如：`DietLog`)
- 將 **`template`** 取代為 **`your-feature`** (連字號，例如：`diet-log`)

### 3. 註冊路由

打開 `src/router/index.ts`，引入並展開該功能的路由：

```typescript
import yourFeatureRoutes from '@/features/your-feature/routes'

const routes = [
  ...yourFeatureRoutes,
  // ... 其他路由
]
```

---

## 📂 目錄職責說明

| 資料夾/檔案        | 職責描述                                         |
| :----------------- | :----------------------------------------------- |
| **`api/`**         | 存放該功能專屬的 API Request 函式。              |
| **`components/`**  | 存放「僅限此功能使用」的 UI 組件。               |
| **`composables/`** | 封裝業務邏輯、狀態管理 (Ref) 與資料請求流程。    |
| **`types/`**       | 定義該功能專用的 TypeScript Interface 與 Type。  |
| **`views/`**       | 頁面級組件，作為路由的進入點。                   |
| **`routes.ts`**    | 定義該功能的路由路徑與 Meta 資訊。               |
| **`index.ts`**     | 功能的「公共介面」，定義哪些東西可以被外部引用。 |

---

## ⚠️ 開發規範 (Rules)

1. **模組封裝性**：
   - A 功能不應該直接 `import` B 功能內部的檔案。
   - 如果需要共用組件，請將其提升至 `src/components/Base`。
   - 如果需要共用邏輯，請將其提升至 `src/composables` (全域)。

2. **路徑引用**：
   - 功能**內部**互相引用請使用 **相對路徑** (例如：`../api`)。
   - 引用**外部**全域資源請使用 **別名路徑** (例如：`@/utils/request`)。

3. **型別管理**：
   - 優先在 `types/index.ts` 定義功能專用型別。
   - 若型別涉及後端通用規範（如 `User`），請統一引用 `@/utils/types`。

---

> **Tip:** 保持 Feature 的獨立性，是為了讓專案在未來規模化時，能夠輕鬆地進行重構或測試。
