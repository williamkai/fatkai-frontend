/**
 * 動作庫管理頁（ExerciseLibraryView）專用：本機優先讀取分流交給共用的 useCatalogLibraryPage，
 * 這裡只帶入動作特有的欄位映射、排序欄位、引用檢查與提示文字。
 * useExerciseList 本身維持純線上行為不變；訓練動作挑選（useExerciseSelector）以 autoFetch: false
 * 直接重用本 composable，與動作庫頁共用同一套本機優先、scope、排序邏輯。
 */
import type { ComputedRef, Ref } from 'vue'

import { SystemModuleCode } from '@/core/types'
import {
  isExerciseReferencedLocally,
  listUsedExerciseServerIds,
} from '@/offline/mirror/catalogReferences'
import { getByClientUuid, removeByClientUuid, updateImageUrl } from '../offline/mirrorRepository'
import { mirrorToExerciseItem } from '../offline/mirrorToItem'
import type { OfflineExerciseInput } from '../offline/types'
import type { CreateExerciseData, ExerciseItem, ExerciseQueryParams } from '../types'

/** CreateExerciseData（表單/API 契約，snake_case）→ OfflineExerciseInput（本機鏡像欄位，
 *  camelCase）的共用映射，本機新建／本機草稿編輯／線上編輯成功後 patch 本機快取三處共用 */
function toOfflineExerciseFields(data: CreateExerciseData): OfflineExerciseInput {
  return {
    name: data.name,
    part: data.part ?? null,
    exerciseType: data.exercise_type ?? null,
    description: data.description ?? null,
  }
}

export interface UseExerciseLibraryPageReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  exerciseList: Ref<ExerciseItem[]>
  totalItems: Ref<number>
  queryParams: ExerciseQueryParams
  fetchExercises: () => Promise<void>
  /** 清空目前顯示的清單，供嵌入的抽屜關閉後使用 */
  clearList: () => void
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingItem: Ref<ExerciseItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: ExerciseItem) => void
  /** imageFile：新增時一併選的代表圖片，綁到建立後的公開根項目（見 useCatalogLibraryPage） */
  submitForm: (data: CreateExerciseData, imageFile?: File | null) => Promise<void>
  /** 離線模式下這筆能不能在本機直接刪除（從未推送過、且沒有本機訓練紀錄在用）；線上模式一律 false，
   *  由元件自己的 canDelete（creator/admin）判斷 */
  isLocallyDeletable: (clientUuid: string) => boolean
  /** 給 ExerciseCard／ExerciseListItem 的 local-deletable prop 用：已同步項目回傳 undefined（交給
   *  元件自己既有的線上 creator/admin 判斷），本機草稿才回傳明確的 true/false（見 isLocallyDeletable） */
  localDeleteVisibility: (clientUuid: string) => boolean | undefined
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
  /** 這一筆能不能上傳代表圖片：需同時開通 EXERCISE_LIB／FILES 模組；本機優先模式下還要看這筆
   *  本機鏡像記錄有沒有真正的伺服器 exercise_id——已同步項目照樣能傳，只有還沒推送的本機草稿
   *  不行（本機草稿沒有真正的伺服器 id，上傳這個動作本質上需要連線打 API）。逐筆判斷，用法比照
   *  localDeleteVisibility：`canUploadImage(item.client_uuid)`。 */
  canUploadImage: (clientUuid: string) => boolean
  /** 新增表單能不能一併選代表圖片（有上傳權限且走線上建立） */
  canAttachImageOnCreate: ComputedRef<boolean>
  isUploadingImage: Ref<boolean>
  /** 目前正在上傳圖片的 item.id；不是這筆就顯示成靜態上傳圖示，是這筆才顯示上傳中動畫 */
  uploadingExerciseId: Ref<number | null>
  handleUploadImage: (id: number, file: File) => Promise<void>
}
export interface UseExerciseLibraryPageOptions {
  /** 掛載時自動讀取第一頁；預設 true。動作挑選抽屜等嵌入頁設 false，開啟時才讀取 */
  autoFetch?: boolean
}

export function useExerciseLibraryPage(
  options?: UseExerciseLibraryPageOptions,
): UseExerciseLibraryPageReturn {
  const exerciseSync = useExerciseCatalogSync()
  const onlineList = useExerciseList()

  const page = useCatalogLibraryPage({
    moduleCode: SystemModuleCode.EXERCISE_LIB,
    autoFetch: options?.autoFetch,
    online: {
      list: onlineList.exerciseList,
      totalItems: onlineList.totalItems,
      queryParams: onlineList.queryParams,
      fetch: onlineList.fetchExercises,
      handleSearch: onlineList.handleSearch,
      changePage: onlineList.changePage,
      handleDelete: onlineList.handleDelete,
      isLoading: onlineList.isLoading,
      loadError: onlineList.loadError,
      showFormDialog: onlineList.showFormDialog,
      editingItem: onlineList.editingItem,
      isFormSubmitting: onlineList.isFormSubmitting,
      openCreate: onlineList.openCreate,
      openEdit: onlineList.openEdit,
      submitForm: onlineList.submitForm,
    },
    sync: exerciseSync,
    getByClientUuid,
    removeByClientUuid,
    updateImageUrl,
    mirrorToItem: mirrorToExerciseItem,
    toOfflineFields: toOfflineExerciseFields,
    isReferencedLocally: isExerciseReferencedLocally,
    listUsedServerIds: listUsedExerciseServerIds,
    keywordRelevance: true,
    // 對照 ExerciseListToolbar.vue 實際會送出的 sort_by（updated_at／name／part）；型別上允許但
    // UI 沒開放的 created_at／exercise_type 本機沒有對應排序邏輯，一律退回 updated_at
    localComparator: (sortBy) =>
      sortBy === 'name' || sortBy === 'part'
        ? (a, b) => {
            const av = a[sortBy] ?? ''
            const bv = b[sortBy] ?? ''
            if (av === bv) return 0
            return av > bv ? 1 : -1
          }
        : null,
    createImageUpload: useExerciseImageUpload,
    messages: {
      itemLabel: '動作',
      updated: '動作已更新（本機儲存，未同步）',
      cannotDeleteLocally: '這個動作已同步或正被本機訓練紀錄使用，離線狀態下無法刪除，請連線後再試',
      syncedDuringConfirm: '這個動作已同步，離線狀態下無法刪除，請連線後再試',
      deletedLocally: '已刪除本機動作',
    },
  })

  return {
    isLoading: page.isLoading,
    loadError: page.loadError,
    exerciseList: page.list,
    totalItems: page.totalItems,
    queryParams: page.queryParams,
    fetchExercises: page.fetch,
    clearList: page.clearList,
    handleSearch: page.handleSearch,
    changePage: page.changePage,
    handleDelete: page.handleDelete,
    showFormDialog: page.showFormDialog,
    editingItem: page.editingItem,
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
    uploadingExerciseId: page.uploadingItemId,
    handleUploadImage: page.handleUploadImage,
  }
}
