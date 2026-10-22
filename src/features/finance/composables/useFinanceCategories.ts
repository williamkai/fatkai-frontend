import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'

import { offlineDb } from '@/offline/storage/db'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeCategoryAPI } from '../api'
import {
  createCategory as createLocalCategory,
  deleteCategory as deleteLocalCategory,
  DuplicateLocalCategoryNameError,
  ensureSeeded as ensureLocalCategoriesSeeded,
  findParentRecord,
  mirrorTable as categoryMirrorTable,
  hasReferences as localCategoryHasReferences,
  getByLocalId as getLocalCategoryByLocalId,
  removeRecord as removeLocalCategory,
  updateCategory as updateLocalCategory,
  upsertFromServer,
} from '../offline/categoryRepository'
import { toCategoryMirrorRecord } from '../offline/pullSync'
import { writeMirrorAfterRemoteSuccess } from '@/offline/mirror/mirrorWriteFeedback'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { FinanceCategoryMirrorRecord } from '../offline/types'
import type {
  CategoryItem,
  CategoryQueryParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceCategoriesOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入頁（僅需既有分類做顯示）應維持預設 false 避免掛載即打 API */
  fetchListOnMount?: boolean
}

export interface UseFinanceCategoriesReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchCategories: () => Promise<void>
  createCategory: (data: CreateCategoryData) => Promise<boolean>
  updateCategory: (id: number, data: UpdateCategoryData) => Promise<boolean>
  deleteCategory: (id: number) => Promise<boolean>
}

function mirrorToItem(
  record: FinanceCategoryMirrorRecord,
  allRecords: FinanceCategoryMirrorRecord[],
): CategoryItem {
  const parentRecord = findParentRecord(record, allRecords)
  return {
    id: localIdFromClientUuid(record.clientUuid),
    client_uuid: record.clientUuid,
    name: record.name,
    category_type: record.categoryType,
    icon: record.icon,
    color: record.color,
    sort_order: record.sortOrder,
    is_system: record.isSystem,
    parent_id: parentRecord ? localIdFromClientUuid(parentRecord.clientUuid) : null,
    parent: parentRecord
      ? {
          id: localIdFromClientUuid(parentRecord.clientUuid),
          name: parentRecord.name,
          icon: parentRecord.icon,
          color: parentRecord.color,
        }
      : null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  }
}

/** CategoryItem.id 是本機合成負數 id（見 mirrorToItem）時，反查回本地鏡像那筆完整記錄 */
async function resolveCategoryRecord(id: number): Promise<FinanceCategoryMirrorRecord | null> {
  return (await getLocalCategoryByLocalId(id)) ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  return (await resolveCategoryRecord(id))?.clientUuid ?? null
}

/** 已同步但仍讀本機鏡像（shouldReadLocalMirror）時，list 給的 id 是合成 id，打 API 前要換回真正
 *  的伺服器 id；還沒推送過（serverId 為 null）就回傳 null，呼叫端要擋下不能打 API。 */
async function resolveServerId(id: number): Promise<number | null> {
  return (await resolveCategoryRecord(id))?.serverId ?? null
}

export function useFinanceCategories(
  options?: UseFinanceCategoriesOptions,
): UseFinanceCategoriesReturn {
  const accessMode = useFinanceAccessMode()

  // 本地優先讀取：shouldReadLocalMirror 為 true 時訂閱本地鏡像，畫面永遠反映最新狀態，見
  // useFinanceAccounts.ts 的同一套設計。掛載時先確保系統分類已種子過，liveQuery 才看得到資料。
  const mirrorRecords = ref<FinanceCategoryMirrorRecord[]>([])

  useLocalMirrorLiveQuery({
    enabled: accessMode.shouldReadLocalMirror,
    onSubscribe: () => void ensureLocalCategoriesSeeded(),
    query: () => offlineDb.financeCategoryMirror.toArray(),
    next: (records) => {
      mirrorRecords.value = records
    },
    errorMessage: '[finance] 讀取分類本地鏡像失敗',
    // 頁面開著時切回線上：原本掛載即拉列表的頁面補抓線上資料
    onDisabled: () => {
      if (options?.fetchListOnMount) void fetchCategories()
    },
  })

  // 比照後端 finance_category_repo.py::paginate_for_user 的 is_system.desc(), sort_order, id 排序
  // 語意；本機合成 id 不具備真正的遞增順序意義，改用 created_at（先建立的在前）當第三層 tie-break。
  const localCategories = computed(() =>
    mirrorRecords.value
      // 已同步過的分類刪除時只標記 pending_delete（見 categoryRepository.ts::deleteCategory），
      // 真正的刪除要等推送成功才發生；畫面清單要排除掉，不然「刪除」看起來成功了但資料還在。
      // 父分類查找仍傳整份 mirrorRecords（未過濾），避免子分類意外查不到父分類。
      .filter((record) => record.syncStatus !== 'pending_delete')
      .map((record) => mirrorToItem(record, mirrorRecords.value))
      .sort((a, b) => {
        if (a.is_system !== b.is_system) return a.is_system ? -1 : 1
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
        return a.created_at.localeCompare(b.created_at)
      }),
  )

  const {
    list: onlineCategories,
    isLoading: onlineLoading,
    loadError: onlineLoadError,
    fetchData: onlineFetch,
  } = useBaseList<CategoryItem, CategoryQueryParams>(
    { ...financeCategoryAPI, list: financeCategoryAPI.listAll },
    { page: 1, per_page: 100 },
  )

  const allCategories = computed(() =>
    accessMode.shouldReadLocalMirror.value ? localCategories.value : onlineCategories.value,
  )
  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoadError.value,
  )
  const isLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoading.value,
  )

  const incomeCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'income'),
  )
  const expenseCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'expense'),
  )

  const fetchCategories = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    await onlineFetch()
  }

  const createCategory = async (data: CreateCategoryData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      // 本機模式下下拉選單的父分類選項一律來自 localCategories，其 .id 全部是合成負數 id
      // （見 mirrorToItem），所以這裡反查對應記錄的 clientUuid，而不是直接把 data.parent_id
      // 當成伺服器 id 使用。
      const parentRecord =
        data.parent_id != null
          ? mirrorRecords.value.find((r) => localIdFromClientUuid(r.clientUuid) === data.parent_id)
          : undefined
      try {
        await createLocalCategory({
          name: data.name,
          categoryType: data.category_type,
          icon: data.icon ?? null,
          color: data.color ?? null,
          sortOrder: data.sort_order ?? 0,
          parentServerId: null,
          parentClientUuid: parentRecord?.clientUuid ?? null,
        })
      } catch (error) {
        if (error instanceof DuplicateLocalCategoryNameError) {
          ElMessage.error(error.message)
          return false
        }
        throw error
      }
      ElMessage.success('分類新增成功（本機儲存，未同步）')
      return true
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，父分類下拉選單的選項來自本機鏡像的合成 id
    // （見 mirrorToItem），打 API 前要換回真正的伺服器 id；比照 updateCategory／deleteCategory
    // 同一套判斷。少了這段會直接把合成 id（例如 -1449472727）當成 parent_id 送給後端，後端找
    // 不到對應分類，回傳 404「找不到父層分類」。
    let parentId = data.parent_id
    if (accessMode.shouldReadLocalMirror.value && data.parent_id != null) {
      const resolved = await resolveServerId(data.parent_id)
      if (resolved == null) {
        ElMessage.error('找不到父分類或尚未完成同步，請稍後再試')
        return false
      }
      parentId = resolved
    }

    try {
      const response = await financeCategoryAPI.create({ ...data, parent_id: parentId })
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '分類新增失敗')
        return false
      }
      ElMessage.success('分類新增成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(() =>
          upsertFromServer(toCategoryMirrorRecord(response.data)),
        )
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類新增失敗')
      return false
    }
  }

  const updateCategory = async (id: number, data: UpdateCategoryData): Promise<boolean> => {
    // 還沒推送過（serverId 為 null：待同步或被後端擋下變成 blocked）的草稿沒有伺服器 id 可打 PATCH，
    // 一律改本機草稿；編輯後狀態回到待同步，使用者才能修正名稱衝突後重新送出（M-025）。
    const record =
      accessMode.shouldReadLocalMirror.value && !accessMode.isLocalOnly.value
        ? await resolveCategoryRecord(id)
        : null
    if (accessMode.isLocalOnly.value || (record && record.serverId == null)) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該分類')
        return false
      }
      try {
        await updateLocalCategory(clientUuid, {
          name: data.name,
          icon: data.icon,
          color: data.color,
          sortOrder: data.sort_order,
        })
      } catch (error) {
        if (error instanceof DuplicateLocalCategoryNameError) {
          ElMessage.error(error.message)
          return false
        }
        throw error
      }
      ElMessage.success(
        accessMode.isLocalOnly.value
          ? '分類更新成功（本機儲存，未同步）'
          : '分類已更新（本機儲存，稍後同步）',
      )
      return true
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，list 給的是合成 id，打 API 前要換回真正的伺服器 id；
    // 純線上（不讀本機鏡像）時 id 本來就是真正的伺服器 id，不用換。
    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const resolved = await resolveServerId(id)
      if (resolved == null) {
        ElMessage.error('找不到該分類或尚未完成同步，請稍後再試')
        return false
      }
      serverId = resolved
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態（M-013、M-014）
    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(categoryMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeCategoryAPI.update(serverId, data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '分類更新失敗')
        return false
      }
      ElMessage.success('分類更新成功')
      if (accessMode.shouldReadLocalMirror.value) {
        const record = toCategoryMirrorRecord(response.data)
        await writeMirrorAfterRemoteSuccess(() =>
          applyOnlineResponse(categoryMirrorTable, mutation, record),
        )
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類更新失敗')
      return false
    }
  }

  const deleteCategory = async (id: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該分類')
        return false
      }
      if (await localCategoryHasReferences(clientUuid)) {
        ElMessage.error('此分類仍被使用（交易或預算），無法刪除')
        return false
      }
      await deleteLocalCategory(clientUuid)
      ElMessage.success('分類刪除成功（本機儲存，未同步）')
      return true
    }

    let serverId = id
    let clientUuidForRemoval: string | null = null
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveCategoryRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該分類或尚未完成同步，請稍後再試')
        return false
      }
      serverId = record.serverId
      clientUuidForRemoval = record.clientUuid
    }

    try {
      const response = await financeCategoryAPI.delete(serverId)
      if (!response.result) {
        ElMessage.error(response.message || '分類刪除失敗')
        return false
      }
      ElMessage.success('分類刪除成功')
      if (clientUuidForRemoval) {
        await writeMirrorAfterRemoteSuccess(() => removeLocalCategory(clientUuidForRemoval))
      }
      await fetchCategories()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類刪除失敗')
      return false
    }
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchCategories()
    })
  }

  return {
    allCategories,
    incomeCategories,
    expenseCategories,
    isLoading,
    loadError,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  }
}
