/**
 * Admin 選 JSON 檔匯入廠商食物資料。檔案是離線腳本產生的 `FoodImportRequest` 本體
 * （`vendor_code` + `items`，每檔最多 500 筆）；選項在畫面勾選。
 * 流程：先試跑（dry_run，即使有問題也回 200 並附逐筆報告）→ 試跑 failed 為 0 才允許正式匯入。
 * 後端是全有或全無，所以正式匯入失敗時不會有寫到一半的資料。
 */
import type { ComputedRef, Ref } from 'vue'

import { AppError, isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminFoodImportAPI } from '../api'
import type { FoodImportItem, FoodImportOptions, FoodImportResult } from '../types'

/** 後端單一請求上限 */
export const FOOD_IMPORT_MAX_ITEMS = 500
/** 前端先擋掉會被 nginx 以 413 截斷的大檔（500 筆約 280KB；nginx 請求上限 1MB，預留選項欄位的餘量） */
const MAX_FILE_BYTES = 900 * 1024

export interface LoadedImportFile {
  fileName: string
  vendorCode: string
  items: FoodImportItem[]
}

export interface UseAdminFoodImportReturn {
  loadedFile: Ref<LoadedImportFile | null>
  options: FoodImportOptions
  isRunning: Ref<boolean>
  /** 最近一次執行的結果（試跑或正式） */
  result: Ref<FoodImportResult | null>
  /** 目前載入的檔案＋選項是否已試跑成功（failed=0）；改檔或改選項會失效 */
  canApply: ComputedRef<boolean>
  loadFile: (file: File) => Promise<void>
  clearFile: () => void
  runDryRun: () => Promise<void>
  apply: () => Promise<void>
}

/** 失敗的 400 回應會在 `data` 帶完整 FoodImportResult；辨認出來才採用，避免誤吃其他錯誤的 data */
function extractFailureReport(error: unknown): FoodImportResult | null {
  if (!(error instanceof AppError) || typeof error.data !== 'object' || error.data === null) {
    return null
  }
  const data = error.data as Partial<FoodImportResult>
  return typeof data.failed === 'number' && Array.isArray(data.items)
    ? (data as FoodImportResult)
    : null
}

function parseImportFile(text: string): Omit<LoadedImportFile, 'fileName'> | string {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return '檔案不是有效的 JSON'
  }
  if (typeof parsed !== 'object' || parsed === null) return '檔案內容必須是 JSON 物件'
  const { vendor_code: vendorCode, items } = parsed as Record<string, unknown>
  if (typeof vendorCode !== 'string' || !vendorCode) return '缺少 vendor_code'
  if (!Array.isArray(items) || items.length === 0) return 'items 必須是非空陣列'
  if (items.length > FOOD_IMPORT_MAX_ITEMS) {
    return `單一檔案最多 ${FOOD_IMPORT_MAX_ITEMS} 筆，目前 ${items.length} 筆，請使用腳本產生的分批檔`
  }
  const invalidIndex = items.findIndex(
    (item) => typeof item !== 'object' || item === null || Array.isArray(item),
  )
  if (invalidIndex >= 0) return `items[${invalidIndex}] 不是物件`
  return { vendorCode, items: items as FoodImportItem[] }
}

export function useAdminFoodImport(): UseAdminFoodImportReturn {
  const loadedFile = ref<LoadedImportFile | null>(null)
  // 與腳本 README 的固定選項一致：已存在就更新、含人工編輯過的、連同未調整的 Fork、補品牌
  const options = reactive<FoodImportOptions>({
    on_existing: 'update',
    include_edited: true,
    update_forks: true,
    update_brand: true,
  })
  const isRunning = ref(false)
  const result = ref<FoodImportResult | null>(null)
  /** 已通過試跑時的「檔案 + 選項」快照；與目前不同就不能直接正式匯入 */
  const dryRunPassedKey = ref<string | null>(null)

  const currentKey = (): string | null =>
    loadedFile.value
      ? JSON.stringify([
          loadedFile.value.fileName,
          loadedFile.value.items.length,
          options.on_existing,
          options.include_edited,
          options.update_forks,
          options.update_brand,
        ])
      : null

  const canApply = computed(
    () => dryRunPassedKey.value !== null && dryRunPassedKey.value === currentKey(),
  )

  const loadFile = async (file: File): Promise<void> => {
    result.value = null
    dryRunPassedKey.value = null
    if (file.size > MAX_FILE_BYTES) {
      loadedFile.value = null
      ElMessage.warning(
        '檔案過大（超過 900KB，後端 nginx 請求上限 1MB），請使用腳本產生的分批檔（每檔最多 500 筆）',
      )
      return
    }
    const parsed = parseImportFile(await file.text())
    if (typeof parsed === 'string') {
      loadedFile.value = null
      ElMessage.warning(parsed)
      return
    }
    loadedFile.value = { fileName: file.name, ...parsed }
  }

  const clearFile = (): void => {
    loadedFile.value = null
    result.value = null
    dryRunPassedKey.value = null
  }

  const run = async (dryRun: boolean): Promise<void> => {
    const file = loadedFile.value
    if (!file || isRunning.value) return
    // update 以外的選項後端會拒絕（需搭配 on_existing=update），送出前一併正規化
    const isUpdate = options.on_existing === 'update'
    isRunning.value = true
    try {
      const response = await adminFoodImportAPI.import({
        vendor_code: file.vendorCode,
        items: file.items,
        dry_run: dryRun,
        on_existing: options.on_existing,
        include_edited: isUpdate && options.include_edited,
        update_forks: isUpdate && options.update_forks,
        update_brand: isUpdate && options.update_brand,
      })
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '匯入失敗')
        return
      }
      result.value = response.data
      if (dryRun) {
        dryRunPassedKey.value = response.data.failed === 0 ? currentKey() : null
        if (response.data.failed > 0) {
          ElMessage.warning(`試跑發現 ${response.data.failed} 筆問題，請先修正再匯入`)
        } else {
          ElMessage.success('試跑通過，可以正式匯入')
        }
      } else {
        dryRunPassedKey.value = null
        ElMessage.success('匯入完成')
      }
    } catch (error: unknown) {
      // 後端失敗時把逐筆報告放在錯誤 data，顯示出來讓 Admin 知道哪幾筆有問題
      const report = extractFailureReport(error)
      if (report) {
        result.value = report
        dryRunPassedKey.value = null
      }
      // 逾時或斷線時伺服器可能已提交，不能宣稱「整批未寫入」
      const applyFailure = isServerUnreachable(error)
        ? '連線逾時或中斷，匯入結果未確定，請重新試跑確認'
        : '匯入失敗，整批未寫入'
      showComposableApiErrorToast(error, dryRun ? '試跑失敗' : applyFailure)
    } finally {
      isRunning.value = false
    }
  }

  return {
    loadedFile,
    options,
    isRunning,
    result,
    canApply,
    loadFile,
    clearFile,
    runDryRun: () => run(true),
    apply: async () => {
      // 「先試跑通過才能正式匯入」的防線放在這裡，不只靠畫面按鈕的 disabled
      if (!canApply.value) {
        ElMessage.warning('請先試跑並確認沒有問題，才能正式匯入')
        return
      }
      await run(false)
    },
  }
}
