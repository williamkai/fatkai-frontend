/**
 * 後臺 Menu Item 管理：列表（useBaseList）＋新增／修改／停用／刪除。
 * 錯誤回饋：409／422 由全域 handleError 顯示後端訊息；404（全域靜音）由這裡補一則並重讀列表。
 */
import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminMenuItemAPI } from '../api'
import { MENU_ITEM_PAGE_SIZE } from '../constants/menuItemInput'
import type { MenuItem, MenuItemCreate, MenuItemQueryParams, MenuItemUpdate } from '../types'

/** 修改結果：not_found 代表菜色已在別處刪除（已提示並重讀），呼叫端應關閉編輯畫面 */
export type MenuItemWriteResult = 'ok' | 'not_found' | 'failed'

export interface UseAdminMenuItemsReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSubmitting: Ref<boolean>
  menuItems: Ref<MenuItem[]>
  total: Ref<number>
  queryParams: MenuItemQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createItem: (data: MenuItemCreate) => Promise<boolean>
  updateItem: (id: number, data: MenuItemUpdate) => Promise<MenuItemWriteResult>
  toggleActive: (item: MenuItem, value: boolean) => Promise<boolean>
  deleteItem: (item: MenuItem) => Promise<boolean>
}

/** 空關鍵字與「全部」篩選不送出 */
export function toMenuItemListParams(params: MenuItemQueryParams): MenuItemQueryParams {
  const { keyword, is_active, ...rest } = params
  const trimmed = keyword?.trim()
  return {
    ...rest,
    ...(trimmed ? { keyword: trimmed } : {}),
    ...(is_active === null || is_active === undefined ? {} : { is_active }),
  }
}

const isNotFound = (error: unknown): boolean =>
  error instanceof AppError && error.code === 'RES_NOT_FOUND'

export function useAdminMenuItems(): UseAdminMenuItemsReturn {
  const {
    list: menuItems,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    isLoading,
    loadError,
  } = useBaseList<MenuItem, MenuItemQueryParams>(
    {
      list: (params) => adminMenuItemAPI.list(toMenuItemListParams(params)),
      delete: adminMenuItemAPI.delete,
    },
    {
      page: 1,
      per_page: MENU_ITEM_PAGE_SIZE,
      keyword: '',
      is_active: null,
      sort_by: 'updated_at',
      order: 'desc',
    },
  )

  const isSubmitting = ref(false)

  /** 失敗時：404 代表別處已刪除，提示後重讀；其他錯誤只補未經全域處理的 toast */
  const handleWriteError = (error: unknown, fallback: string): void => {
    showComposableApiErrorToast(error, fallback)
    if (isNotFound(error)) void fetchData()
  }

  const submit = async (
    run: () => Promise<{ result: boolean; message?: string }>,
    successMessage: string,
    failMessage: string,
  ): Promise<MenuItemWriteResult> => {
    if (isSubmitting.value) return 'failed'
    isSubmitting.value = true
    try {
      const response = await run()
      if (!response.result) {
        ElMessage.error(response.message || failMessage)
        return 'failed'
      }
      ElMessage.success(successMessage)
      void fetchData()
      return 'ok'
    } catch (error: unknown) {
      handleWriteError(error, failMessage)
      return isNotFound(error) ? 'not_found' : 'failed'
    } finally {
      isSubmitting.value = false
    }
  }

  const createItem = async (data: MenuItemCreate): Promise<boolean> =>
    (await submit(() => adminMenuItemAPI.create(data), '菜色已新增', '新增菜色失敗')) === 'ok'

  const updateItem = (id: number, data: MenuItemUpdate): Promise<MenuItemWriteResult> =>
    submit(() => adminMenuItemAPI.update(id, data), '菜色已更新', '更新菜色失敗')

  const toggleActive = async (item: MenuItem, value: boolean): Promise<boolean> =>
    (await submit(
      () => adminMenuItemAPI.update(item.id, { is_active: value }),
      value ? `「${item.name}」已啟用` : `「${item.name}」已停用`,
      '切換啟用狀態失敗',
    )) === 'ok'

  const deleteItem = (item: MenuItem): Promise<boolean> =>
    handleDelete(item.id, `確定要刪除「${item.name}」嗎？刪除後名稱可再使用。`, (error) =>
      handleWriteError(error, '刪除菜色失敗'),
    )

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    isSubmitting,
    menuItems,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    createItem,
    updateItem,
    toggleActive,
    deleteItem,
  }
}
