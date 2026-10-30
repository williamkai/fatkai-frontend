import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'

import type { FoodImportResult } from '../types'
import { useAdminFoodImport } from './useAdminFoodImport'

const mocks = vi.hoisted(() => ({
  importFood: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({ adminFoodImportAPI: { import: mocks.importFood } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning, error: mocks.error },
}))

const jsonFile = (content: unknown, name = 'family-import-001.json'): File =>
  new File([typeof content === 'string' ? content : JSON.stringify(content)], name, {
    type: 'application/json',
  })

const validBody = {
  vendor_code: 'family_mart',
  items: [{ vendor_product_code: '1', name: '飯糰', category_code: 'rice_roll' }],
}

function result(overrides: Partial<FoodImportResult> = {}): FoodImportResult {
  return {
    dry_run: true,
    created: 1,
    linked: 0,
    updated: 0,
    skipped: 0,
    forks_updated: 0,
    failed: 0,
    items: [],
    ...overrides,
  }
}

describe('useAdminFoodImport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('載入合法檔案後帶出廠商代碼與筆數', async () => {
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    expect(state.loadedFile.value).toMatchObject({
      fileName: 'family-import-001.json',
      vendorCode: 'family_mart',
    })
    expect(state.loadedFile.value?.items).toHaveLength(1)
  })

  it('檔案超過 900KB 時不載入並提示過大', async () => {
    const state = useAdminFoodImport()
    const oversized = jsonFile({ ...validBody, padding: 'x'.repeat(900 * 1024) })

    await state.loadFile(oversized)

    expect(state.loadedFile.value).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('檔案過大'))
  })

  it.each([
    ['不是 JSON', '{oops', '不是有效的 JSON'],
    ['缺 vendor_code', { items: validBody.items }, '缺少 vendor_code'],
    ['items 為空', { vendor_code: 'family_mart', items: [] }, '非空陣列'],
    [
      '超過 500 筆',
      { vendor_code: 'family_mart', items: Array.from({ length: 501 }, () => ({})) },
      '最多 500 筆',
    ],
    ['項目不是物件', { vendor_code: 'family_mart', items: [1] }, 'items[0]'],
  ])('拒絕不合法的檔案：%s', async (_label, content, expected) => {
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(content))

    expect(state.loadedFile.value).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining(expected))
  })

  it('試跑送出 dry_run=true 與畫面選項；通過（failed=0）後才允許正式匯入', async () => {
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result() })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    expect(state.canApply.value).toBe(false)

    await state.runDryRun()

    expect(mocks.importFood).toHaveBeenCalledWith({
      vendor_code: 'family_mart',
      items: validBody.items,
      dry_run: true,
      on_existing: 'update',
      include_edited: true,
      update_forks: true,
      update_brand: true,
    })
    expect(state.canApply.value).toBe(true)
  })

  it('試跑有失敗項目時不能正式匯入', async () => {
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result({ failed: 2 }) })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    await state.runDryRun()

    expect(state.canApply.value).toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('2 筆問題'))
  })

  it('試跑通過後改選項，需重新試跑才能正式匯入', async () => {
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result() })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()

    state.options.update_forks = false

    expect(state.canApply.value).toBe(false)
  })

  it('改選「略過」時，依賴 update 的選項不會送出 true（後端會拒絕）', async () => {
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result() })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    state.options.on_existing = 'skip'

    await state.runDryRun()

    expect(mocks.importFood).toHaveBeenCalledWith(
      expect.objectContaining({
        on_existing: 'skip',
        include_edited: false,
        update_forks: false,
        update_brand: false,
      }),
    )
  })

  it('正式匯入送 dry_run=false，完成後需重新試跑才能再匯入', async () => {
    mocks.importFood
      .mockResolvedValueOnce({ result: true, data: result() })
      .mockResolvedValueOnce({ result: true, data: result({ dry_run: false }) })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()

    await state.apply()

    expect(mocks.importFood).toHaveBeenLastCalledWith(expect.objectContaining({ dry_run: false }))
    expect(state.result.value?.dry_run).toBe(false)
    expect(state.canApply.value).toBe(false)
  })

  it('正式匯入 API 丟錯時交給共用錯誤提示，不覆寫試跑結果', async () => {
    const error = new Error('boom')
    mocks.importFood
      .mockResolvedValueOnce({ result: true, data: result() })
      .mockRejectedValueOnce(error)
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    await state.runDryRun()
    await state.apply()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '匯入失敗，整批未寫入')
    // 失敗不覆寫結果：畫面仍顯示最近一次成功的試跑報告
    expect(state.result.value?.dry_run).toBe(true)
  })

  it('失敗的 400 回應帶完整報告時顯示在結果區，並讓試跑失效', async () => {
    const report = result({ failed: 1 })
    const error = new AppError({
      message: '匯入失敗',
      code: 'VALIDATION_ERROR',
      status: 400,
      handled: false,
      data: report,
    })
    mocks.importFood.mockRejectedValueOnce(error)
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    await state.runDryRun()

    expect(state.result.value).toEqual(report)
    expect(state.canApply.value).toBe(false)
  })

  it('正式匯入逾時或斷線時不宣稱「整批未寫入」，因為伺服器可能已提交', async () => {
    const error = new AppError({ message: 'timeout', code: 'UNKNOWN', status: 0, handled: false })
    mocks.importFood
      .mockResolvedValueOnce({ result: true, data: result() })
      .mockRejectedValueOnce(error)
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    await state.runDryRun()
    await state.apply()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '連線逾時或中斷，匯入結果未確定，請重新試跑確認',
    )
  })

  it('未試跑通過就直接呼叫 apply 不會送出 API（防護不只靠畫面按鈕）', async () => {
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))

    await state.apply()

    expect(mocks.importFood).not.toHaveBeenCalled()
  })

  it('試跑有失敗項目時直接呼叫 apply 同樣不送出', async () => {
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result({ failed: 1 }) })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()
    mocks.importFood.mockClear()

    await state.apply()

    expect(mocks.importFood).not.toHaveBeenCalled()
  })

  it.each([
    null,
    1,
    '"text"',
    { vendor_code: 'family_mart', items: [null] },
    { vendor_code: 'family_mart', items: [[]] },
  ])('拒絕非物件檔案或陣列／null 項目：%j', async (body: unknown) => {
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(body))
    expect(state.loadedFile.value).toBeNull()
    expect(state.canApply.value).toBe(false)
    expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/JSON 物件|items\[0\]/),
    )
  })

  it('未選檔試跑不發 API；移除會同時清除檔案、結果與正式匯入資格', async () => {
    const state = useAdminFoodImport()
    await state.runDryRun()
    expect(mocks.importFood).not.toHaveBeenCalled()
    mocks.importFood.mockResolvedValueOnce({ result: true, data: result() })
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()
    expect(state.canApply.value).toBe(true)
    state.clearFile()
    expect(state.loadedFile.value).toBeNull()
    expect(state.result.value).toBeNull()
    expect(state.canApply.value).toBe(false)
  })

  it.each([true, false])(
    'dry_run=%s 執行中阻止重複試跑與正式匯入，完成後解除 loading',
    async (dryRun: boolean) => {
      const state = useAdminFoodImport()
      await state.loadFile(jsonFile(validBody))
      mocks.importFood.mockResolvedValueOnce({ result: true, data: result() })
      await state.runDryRun()
      mocks.importFood.mockClear()
      let resolveImport!: (response: { result: boolean; data: FoodImportResult }) => void
      mocks.importFood.mockReturnValueOnce(
        new Promise<{ result: boolean; data: FoodImportResult }>((resolve) => {
          resolveImport = resolve
        }),
      )
      const pending = dryRun ? state.runDryRun() : state.apply()
      expect(state.isRunning.value).toBe(true)
      await state.runDryRun()
      await state.apply()
      expect(mocks.importFood).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ dry_run: dryRun }),
      )
      resolveImport({ result: true, data: result({ dry_run: dryRun }) })
      await pending
      expect(state.isRunning.value).toBe(false)
      expect(state.result.value?.dry_run).toBe(dryRun)
    },
  )

  it.each([
    [{ result: false, message: '權限不足' }, '權限不足'],
    [{ result: false }, '匯入失敗'],
    [{ result: true, data: null }, '匯入失敗'],
  ])('語意失敗或缺少結果只顯示一次錯誤，不取得匯入資格：%j', async (response, message) => {
    mocks.importFood.mockResolvedValueOnce(response)
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message)
    expect(state.result.value).toBeNull()
    expect(state.canApply.value).toBe(false)
    expect(state.isRunning.value).toBe(false)
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('試跑例外交給共用回饋，解除執行狀態且可重試', async () => {
    const error = new Error('forbidden')
    mocks.importFood
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({ result: true, data: result() })
    const state = useAdminFoodImport()
    await state.loadFile(jsonFile(validBody))
    await state.runDryRun()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(error, '試跑失敗')
    expect(state.isRunning.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    await state.runDryRun()
    expect(state.canApply.value).toBe(true)
  })
})
