/**
 * 食物庫管理頁（FoodLibraryView）專用：本機優先讀取分流交給共用的 useCatalogLibraryPage，
 * 這裡只帶入食物特有的欄位映射、排序欄位、引用檢查與提示文字。
 * useFoodList 本身維持純線上行為不變；飲食紀錄新增框（useDietLogManagerFlow）以 autoFetch: false
 * 直接重用本 composable，與食物庫頁共用同一套本機優先、scope、排序邏輯。
 */
import type { ComputedRef, Ref } from 'vue'

import { SystemModuleCode } from '@/core/types'
import { isFoodReferencedLocally, listUsedFoodServerIds } from '@/offline/mirror/catalogReferences'
import { getByClientUuid, removeByClientUuid, updateImageUrl } from '../offline/mirrorRepository'
import { mirrorToFoodItem } from '../offline/mirrorToItem'
import { matchesFoodFilters } from '../offline/foodFilters'
import { syncProgress } from '../offline/pullSync'
import type { OfflineFoodInput } from '../offline/types'
import type {
  CreateFoodData,
  FoodCategory,
  FoodItem,
  FoodOptionItem,
  FoodQueryParams,
  FoodVendor,
} from '../types'

/** CreateFoodData（表單/API 契約，snake_case）→ OfflineFoodInput（本機鏡像欄位，camelCase）
 *  的共用映射，本機新建／本機草稿編輯／線上編輯成功後 patch 本機快取三處共用 */
function toOfflineFoodFields(
  data: CreateFoodData,
  vendors: readonly FoodVendor[],
  categories: readonly FoodCategory[],
): OfflineFoodInput {
  // 廠商／分類名稱隨食物內嵌存放；清單裡找不到的 id（已停用）略過，下次 pull 會由伺服器值覆蓋
  const vendorById = new Map(vendors.map((vendor) => [vendor.id, vendor]))
  const selectedVendors = (data.vendor_ids ?? []).flatMap((id) => {
    const vendor = vendorById.get(id)
    return vendor ? [{ id: vendor.id, name: vendor.name }] : []
  })
  const category =
    data.category_id != null ? categories.find((item) => item.id === data.category_id) : undefined
  return {
    name: data.name,
    brand: data.brand ?? null,
    description: data.description ?? null,
    servingAmount: data.serving_amount ?? 1,
    servingUnit: data.serving_unit ?? 'g',
    totalServings: data.total_servings ?? 1,
    calories: data.calories,
    protein: data.protein,
    fat: data.fat,
    carbohydrates: data.carbohydrates,
    saturatedFat: data.saturated_fat ?? null,
    transFat: data.trans_fat ?? null,
    sugar: data.sugar ?? null,
    fiber: data.fiber ?? null,
    sodium: data.sodium ?? null,
    vendors: selectedVendors,
    categoryId: data.category_id ?? null,
    categoryName: category?.name ?? null,
    caffeine: data.caffeine ?? null,
    allergens: data.allergens ?? null,
  }
}

export interface UseFoodLibraryPageReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  foodList: Ref<FoodItem[]>
  totalItems: Ref<number>
  queryParams: FoodQueryParams
  fetchFoods: () => Promise<void>
  /** 清空目前顯示的清單，供嵌入的抽屜關閉後使用 */
  clearList: () => void
  handleSearch: () => void
  changePage: (page: number) => void
  /** 使用者在「飲食紀錄搜尋捷徑」設定的關鍵字，食物庫沿用同一份偏好供快速點選查詢 */
  dietSearchKeywords: ComputedRef<string[]>
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingFood: Ref<FoodItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (food: FoodItem) => void
  /** imageFile：新增時一併選的代表圖片，綁到建立後的公開根項目（見 useCatalogLibraryPage） */
  submitForm: (data: CreateFoodData, imageFile?: File | null) => Promise<void>
  /** 離線模式下這筆能不能在本機直接刪除（從未推送過、且沒有本機飲食紀錄在用）；線上模式一律 false，
   *  由元件自己的 canDelete（creator/admin）判斷 */
  isLocallyDeletable: (clientUuid: string) => boolean
  /** 給 FoodCard／FoodListItem 的 local-deletable prop 用：已同步項目回傳 undefined（交給元件自己
   *  既有的線上 creator/admin 判斷），本機草稿才回傳明確的 true/false（見 isLocallyDeletable） */
  localDeleteVisibility: (clientUuid: string) => boolean | undefined
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
  /** 這一筆能不能上傳代表圖片：需同時開通 FOOD_LIB／FILES 模組；本機優先模式下還要看這筆本機
   *  鏡像記錄有沒有真正的伺服器 food_id——已同步項目照樣能傳，只有還沒推送的本機草稿不行
   *  （本機草稿沒有真正的伺服器 id，上傳這個動作本質上需要連線打 API）。逐筆判斷，用法比照
   *  localDeleteVisibility：`canUploadImage(food.client_uuid)`。 */
  canUploadImage: (clientUuid: string) => boolean
  /** 新增表單能不能一併選代表圖片（有上傳權限且走線上建立） */
  canAttachImageOnCreate: ComputedRef<boolean>
  isUploadingImage: Ref<boolean>
  /** 目前正在上傳圖片的 food.id；不是這筆就顯示成靜態上傳圖示，是這筆才顯示上傳中動畫 */
  uploadingFoodId: Ref<number | null>
  handleUploadImage: (id: number, file: File) => Promise<void>
  /** 篩選與表單選單用的廠商／分類／通路／過敏原清單 */
  vendors: Ref<FoodVendor[]>
  categories: Ref<FoodCategory[]>
  channelOptions: Ref<FoodOptionItem[]>
  allergenOptions: Ref<FoodOptionItem[]>
  allergenLabels: ComputedRef<Record<string, string>>
  /** 首次全量同步（多頁）的進度；沒在同步為 null */
  syncProgress: Ref<{ loaded: number; total: number } | null>
}

export interface UseFoodLibraryPageOptions {
  /** 掛載時自動讀取第一頁；預設 true。飲食紀錄抽屜等嵌入頁設 false，開啟時才讀取 */
  autoFetch?: boolean
}

export function useFoodLibraryPage(options?: UseFoodLibraryPageOptions): UseFoodLibraryPageReturn {
  const foodSync = useFoodCatalogSync()
  const { dietSearchKeywords, ensureLoaded: ensurePreferencesLoaded } = useUserPreferences()
  const onlineList = useFoodList()
  // 讀取來源跟著 page 的本機優先判斷走；page 在下面才建立，所以以函式延後取值
  let readLocal: () => boolean = () => false
  const reference = useFoodReferenceData(() => readLocal())

  const page = useCatalogLibraryPage({
    moduleCode: SystemModuleCode.FOOD_LIB,
    autoFetch: options?.autoFetch,
    online: {
      list: onlineList.foodList,
      totalItems: onlineList.totalItems,
      queryParams: onlineList.queryParams,
      fetch: onlineList.fetchFoods,
      handleSearch: onlineList.handleSearch,
      changePage: onlineList.changePage,
      handleDelete: onlineList.handleDelete,
      isLoading: onlineList.isLoading,
      loadError: onlineList.loadError,
      showFormDialog: onlineList.showFormDialog,
      editingItem: onlineList.editingFood,
      isFormSubmitting: onlineList.isFormSubmitting,
      openCreate: onlineList.openCreate,
      openEdit: onlineList.openEdit,
      submitForm: onlineList.submitForm,
    },
    sync: foodSync,
    getByClientUuid,
    removeByClientUuid,
    updateImageUrl,
    mirrorToItem: mirrorToFoodItem,
    toOfflineFields: (data) =>
      toOfflineFoodFields(data, reference.vendors.value, reference.categories.value),
    localFilter: (record, query) =>
      matchesFoodFilters(record, query, reference.vendorChannelMap.value),
    isReferencedLocally: isFoodReferencedLocally,
    listUsedServerIds: listUsedFoodServerIds,
    keywordRelevance: true,
    // 對照 FoodListToolbar.vue 實際會送出的 sort_by（updated_at／calories／protein）；
    // fat／carbohydrates 本機鏡像本來就有欄位一併支援，created_at 本機沒有對應資料，退回 updated_at
    localComparator: (sortBy) =>
      sortBy === 'calories' ||
      sortBy === 'protein' ||
      sortBy === 'fat' ||
      sortBy === 'carbohydrates'
        ? (a, b) => a[sortBy] - b[sortBy]
        : null,
    createImageUpload: useFoodImageUpload,
    messages: {
      itemLabel: '食物',
      updated: '食物已更新（本機儲存，未同步）',
      cannotDeleteLocally: '這筆食物已同步或正被本機飲食紀錄使用，離線狀態下無法刪除，請連線後再試',
      syncedDuringConfirm: '這筆食物已同步，離線狀態下無法刪除，請連線後再試',
      deletedLocally: '已刪除本機食物',
    },
  })

  readLocal = () => page.shouldReadLocalMirror.value

  onMounted(() => {
    void ensurePreferencesLoaded()
    // 嵌入頁（autoFetch: false，如飲食紀錄抽屜）沒有篩選與表單，不需要這些清單
    if (options?.autoFetch !== false) void reference.load()
  })
  // 本機／線上模式切換（斷線、關閉同步）時改從另一個來源重讀
  watch(
    () => page.shouldReadLocalMirror.value,
    () => {
      if (options?.autoFetch !== false) void reference.load()
    },
  )

  return {
    isLoading: page.isLoading,
    loadError: page.loadError,
    foodList: page.list,
    totalItems: page.totalItems,
    queryParams: page.queryParams,
    fetchFoods: page.fetch,
    clearList: page.clearList,
    handleSearch: page.handleSearch,
    changePage: page.changePage,
    dietSearchKeywords,
    handleDelete: page.handleDelete,
    showFormDialog: page.showFormDialog,
    editingFood: page.editingItem,
    isFormSubmitting: page.isFormSubmitting,
    openCreate: page.openCreate,
    openEdit: page.openEdit,
    submitForm: page.submitForm,
    isLocallyDeletable: page.isLocallyDeletable,
    localDeleteVisibility: page.localDeleteVisibility,
    isOnline: page.isOnline,
    isPwaStandalone: page.isPwaStandalone,
    isSyncing: page.isSyncing,
    shouldReadLocalMirror: page.shouldReadLocalMirror,
    syncNow: page.syncNow,
    canUploadImage: page.canUploadImage,
    canAttachImageOnCreate: page.canAttachImageOnCreate,
    isUploadingImage: page.isUploadingImage,
    uploadingFoodId: page.uploadingItemId,
    handleUploadImage: page.handleUploadImage,
    vendors: reference.vendors,
    categories: reference.categories,
    channelOptions: reference.channelOptions,
    allergenOptions: reference.allergenOptions,
    allergenLabels: reference.allergenLabels,
    syncProgress,
  }
}
