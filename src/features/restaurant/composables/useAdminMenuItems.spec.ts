import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { MAX_IMAGE_SIZE_BYTES } from '@/core/utils/imageUpload'

import type { MenuItem, MenuItemCreate, MenuItemFileUpload } from '../types'
import {
  toMenuItemListParams,
  useAdminMenuItems,
  type UseAdminMenuItemsReturn,
} from './useAdminMenuItems'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../api', () => ({
  adminMenuItemAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.remove,
    upload: mocks.upload,
  },
}))
vi.mock('@/core/ui/appErrorFeedback', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/core/ui/appErrorFeedback')>()
  return {
    ...original,
    showComposableApiErrorToast: mocks.showComposableApiErrorToast.mockImplementation(
      original.showComposableApiErrorToast,
    ),
  }
})
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error, warning: mocks.warning },
  ElMessageBox: { confirm: mocks.confirm },
}))

const item: MenuItem = {
  id: 7,
  name: '雞腿便當',
  description: null,
  image_url: null,
  price: 120,
  calories: 750.5,
  protein: 35.25,
  fat: 20,
  carbohydrates: 90.1,
  sodium: 1200,
  is_active: true,
  created_at: '2026-11-01T02:00:00Z',
  updated_at: '2026-11-02T02:00:00Z',
}

const payload: MenuItemCreate = {
  name: item.name,
  price: item.price,
  calories: item.calories,
  protein: item.protein,
  fat: item.fat,
  carbohydrates: item.carbohydrates,
  sodium: item.sodium,
  is_active: true,
}

const page = (items: MenuItem[]) => ({
  result: true,
  data: { items, total: items.length, page: 1, per_page: 20, total_pages: 1 },
})

const notFound = (): AppError =>
  new AppError({
    message: '菜色不存在或已刪除',
    code: 'RES_NOT_FOUND',
    status: 404,
    handled: false,
  })

const image = (): File => new File(['image'], 'menu.png', { type: 'image/png' })
const uploaded: ApiResponse<MenuItemFileUpload> = {
  result: true,
  data: { id: 30, url: '/v1/files/public/menu.png', filename: 'menu.png' },
}

async function setup(): Promise<UseAdminMenuItemsReturn> {
  let api: UseAdminMenuItemsReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useAdminMenuItems()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue(page([{ ...item }]))
  mocks.upload.mockResolvedValue(uploaded)
  mocks.confirm.mockResolvedValue('confirm')
})

describe('toMenuItemListParams', () => {
  it('空關鍵字與「全部」篩選不送出，關鍵字去空白（F3）', () => {
    expect(
      toMenuItemListParams({ page: 1, keyword: '  ', is_active: null, sort_by: 'name' }),
    ).toEqual({ page: 1, sort_by: 'name' })
    expect(toMenuItemListParams({ keyword: ' 便當 ', is_active: false })).toEqual({
      keyword: '便當',
      is_active: false,
    })
  })
})

describe('useAdminMenuItems', () => {
  it('掛載時以預設參數載入第 1 頁（F1）', async () => {
    const api = await setup()
    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 20,
      sort_by: 'updated_at',
      order: 'desc',
    })
    expect(api.menuItems.value).toEqual([item])
  })

  it('搜尋時回到第 1 頁並帶新參數（F3）', async () => {
    const api = await setup()
    api.queryParams.page = 3
    api.queryParams.keyword = '雞'
    api.queryParams.is_active = true
    api.handleSearch()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      keyword: '雞',
      is_active: true,
      sort_by: 'updated_at',
      order: 'desc',
    })
  })

  it('新增成功：提示一次並重讀列表（F5）', async () => {
    const api = await setup()
    mocks.create.mockResolvedValue({ result: true, data: item })
    await expect(api.createItem(payload)).resolves.toEqual(item)
    await flushPromises()
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('同名 409 已由全域處理：回傳 null、不重複提示（F8）', async () => {
    const api = await setup()
    const conflict = new AppError({
      message: '已有同名菜色',
      code: 'RES_CONFLICT',
      status: 409,
      handled: true,
    })
    mocks.create.mockRejectedValue(conflict)
    await expect(api.createItem(payload)).resolves.toBeNull()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(conflict, '新增菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it('修改成功回 ok；409 等其他錯誤回 failed', async () => {
    const api = await setup()
    mocks.update.mockResolvedValueOnce({ result: true, data: item })
    await expect(api.updateItem(7, { price: 130 })).resolves.toBe('ok')
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '已有同名菜色', code: 'RES_CONFLICT', status: 409, handled: true }),
    )
    await expect(api.updateItem(7, { name: '排骨便當' })).resolves.toBe('failed')
  })

  it('列表切換停用只送 is_active（F10）', async () => {
    const api = await setup()
    mocks.update.mockResolvedValue({ result: true, data: { ...item, is_active: false } })
    await expect(api.toggleActive(item, false)).resolves.toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(7, { is_active: false })
    expect(mocks.success).toHaveBeenCalledWith('「雞腿便當」已停用')
  })

  it('仍有訂購餐次使用的菜色：確認刪除後只顯示一則 409 並保留該列（J15）', async () => {
    const api = await setup()
    const message = '仍有訂購餐次使用此菜色，無法刪除；請改為停用'
    mocks.remove.mockRejectedValueOnce(
      new AppError({ status: 409, code: 'RES_CONFLICT', message, handled: true }),
    )
    mocks.error(message)
    expect(await api.deleteItem(item)).toBe(false)
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(7)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(api.menuItems.value).toEqual([item])
  })

  it('刪除：確認後呼叫 DELETE、提示一次並重讀（F11）', async () => {
    const api = await setup()
    mocks.remove.mockResolvedValue({ result: true, data: true })
    await expect(api.deleteItem(item)).resolves.toBe(true)
    await flushPromises()
    expect(mocks.remove).toHaveBeenCalledWith(7)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('刪除時取消確認：不發請求（F11）', async () => {
    const api = await setup()
    mocks.confirm.mockRejectedValue('cancel')
    await expect(api.deleteItem(item)).resolves.toBe(false)
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('修改遇到 404：提示一次並重讀列表（F12）', async () => {
    const api = await setup()
    const error = notFound()
    mocks.update.mockRejectedValue(error)
    await expect(api.updateItem(7, { price: 130 })).resolves.toBe('not_found')
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('刪除遇到 404：提示一次並重讀列表（F12）', async () => {
    const api = await setup()
    const error = notFound()
    mocks.remove.mockRejectedValue(error)
    await expect(api.deleteItem(item)).resolves.toBe(false)
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('停用菜色也能上傳：提示一次並重讀排序後的列表（G2）', async () => {
    mocks.list.mockResolvedValueOnce(page([{ ...item, is_active: false }]))
    const api = await setup()
    const file = image()
    const withImage: MenuItem = { ...item, is_active: false, image_url: uploaded.data.url }
    mocks.list.mockResolvedValueOnce(page([withImage]))

    await expect(api.uploadImage(item.id, file)).resolves.toBe(uploaded.data.url)
    await flushPromises()

    expect(mocks.upload).toHaveBeenCalledWith(item.id, file)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('圖片上傳成功')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(api.menuItems.value).toEqual([withImage])
  })

  it('替換成功先更新縮圖，重讀完成後反映新的順序（G3）', async () => {
    const another: MenuItem = { ...item, id: 8, name: '排骨便當' }
    mocks.list.mockResolvedValueOnce(page([another, { ...item, image_url: '/old.png' }]))
    const api = await setup()
    let finishFetch!: (response: ReturnType<typeof page>) => void
    mocks.list.mockReturnValueOnce(
      new Promise<ReturnType<typeof page>>((resolve) => {
        finishFetch = resolve
      }),
    )

    await api.uploadImage(item.id, image())
    expect(api.menuItems.value[1]?.image_url).toBe(uploaded.data.url)
    finishFetch(page([{ ...item, image_url: uploaded.data.url }, another]))
    await flushPromises()
    expect(api.menuItems.value.map((row) => row.id)).toEqual([7, 8])
    expect(api.menuItems.value[0]?.image_url).toBe(uploaded.data.url)
  })

  it.each([
    ['非圖片', () => new File(['text'], 'menu.txt', { type: 'text/plain' }), '僅支援'],
    [
      '超過 10 MB',
      () => new File([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1)], 'menu.png', { type: 'image/png' }),
      '圖片大小超過限制',
    ],
  ])('%s 只提示一次，不發送上傳或重讀請求（G4）', async (_label, makeFile, message) => {
    const api = await setup()
    await expect(api.uploadImage(item.id, makeFile())).resolves.toBeNull()
    expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(message))
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])(
    '400 handled=%s：只顯示一次後端訊息，保留舊縮圖（G5）',
    async (handled) => {
      mocks.list.mockResolvedValueOnce(page([{ ...item, image_url: '/old.png' }]))
      const api = await setup()
      const error = new AppError({
        message: '檔案內容與宣告的格式不一致',
        code: 'BIZ_RULE_VIOLATION',
        status: 400,
        handled,
      })
      // handled=true 模擬全域已顯示後端訊息。
      if (handled) mocks.error(error.message)
      mocks.upload.mockRejectedValueOnce(error)

      await expect(api.uploadImage(item.id, image())).resolves.toBeNull()

      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(error.message)
      expect(mocks.success).not.toHaveBeenCalled()
      expect(mocks.list).toHaveBeenCalledTimes(1)
      expect(api.menuItems.value[0]?.image_url).toBe('/old.png')
      expect(api.isUploading.value).toBe(false)
    },
  )

  it('上傳 404：顯示一次並重讀，移除已刪菜色（G6）', async () => {
    const api = await setup()
    mocks.upload.mockRejectedValueOnce(notFound())
    mocks.list.mockResolvedValueOnce(page([]))

    await expect(api.uploadImage(item.id, image())).resolves.toBeNull()
    await flushPromises()

    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('菜色不存在或已刪除')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(api.menuItems.value).toEqual([])
  })

  it('上傳中再次選檔：提示上傳進行中，只送出一次（G7）', async () => {
    const api = await setup()
    let finishUpload!: (response: ApiResponse<MenuItemFileUpload>) => void
    mocks.upload.mockReturnValueOnce(
      new Promise<ApiResponse<MenuItemFileUpload>>((resolve) => {
        finishUpload = resolve
      }),
    )
    const pending = api.uploadImage(item.id, image())
    expect(api.isUploading.value).toBe(true)

    await expect(api.uploadImage(8, image())).resolves.toBeNull()
    expect(mocks.warning).toHaveBeenCalledExactlyOnceWith('目前有圖片上傳進行中，請稍後再試')
    expect(mocks.upload).toHaveBeenCalledTimes(1)
    finishUpload(uploaded)
    await pending
    expect(api.isUploading.value).toBe(false)
  })

  it('admin 沿用 API 上傳，不因瀏覽器離線旗標擋下', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const api = await setup()
    await api.uploadImage(item.id, image())
    expect(mocks.upload).toHaveBeenCalledTimes(1)
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('先完成建立才上傳，完成前阻擋重複新增（G8）', async () => {
    const api = await setup()
    const file = image()
    let finishCreate!: (response: ApiResponse<MenuItem>) => void
    mocks.create.mockReturnValueOnce(
      new Promise<ApiResponse<MenuItem>>((resolve) => {
        finishCreate = resolve
      }),
    )
    const pending = api.createItem(payload, file)
    expect(api.isSubmitting.value).toBe(true)
    expect(mocks.upload).not.toHaveBeenCalled()
    await expect(api.createItem(payload, file)).resolves.toBeNull()

    mocks.list
      .mockResolvedValueOnce(page([item]))
      .mockResolvedValueOnce(page([{ ...item, image_url: uploaded.data.url }]))
    finishCreate({ result: true, data: item })
    await expect(pending).resolves.toEqual(item)
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.upload).toHaveBeenCalledExactlyOnceWith(item.id, file)
    expect(mocks.list).toHaveBeenCalledTimes(3)
    expect(api.menuItems.value[0]?.image_url).toBe(uploaded.data.url)
    expect(api.isSubmitting.value).toBe(false)
  })

  it('附圖失敗仍回傳新菜色並保留列表資料，只提示一次圖片錯誤（G9）', async () => {
    const api = await setup()
    mocks.create.mockResolvedValueOnce({ result: true, data: item })
    mocks.upload.mockRejectedValueOnce(
      new AppError({
        message: '檔案儲存服務暫時無法使用，請稍後再試',
        code: 'SYS_FILE_STORAGE_UNAVAILABLE',
        status: 503,
        handled: false,
      }),
    )

    await expect(api.createItem(payload, image())).resolves.toEqual(item)
    await flushPromises()

    expect(api.menuItems.value).toEqual([item])
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('檔案儲存服務暫時無法使用，請稍後再試')
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('菜色已新增')
    expect(api.isSubmitting.value).toBe(false)
  })

  it('沒有選圖時只建立，不發上傳請求（G10）', async () => {
    const api = await setup()
    mocks.create.mockResolvedValueOnce({ result: true, data: item })
    await expect(api.createItem(payload, null)).resolves.toEqual(item)
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('建立失敗不再上傳', async () => {
    const api = await setup()
    mocks.create.mockResolvedValueOnce({ result: false, message: '已有同名菜色' })
    await expect(api.createItem(payload, image())).resolves.toBeNull()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('已有同名菜色')
    expect(mocks.upload).not.toHaveBeenCalled()
  })
})
