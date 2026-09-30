/**
 * 刪除確認 → 執行刪除 API → 成功 toast／失敗 toast 的共用流程（列表頁與非 BaseList 功能共用）。
 */
import type { ElMessageBoxOptions } from 'element-plus'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { defaultMessageBoxConfirmDeleteOptions } from '@/core/ui/messageBoxDefaults'

export interface ConfirmAndDeleteOptions {
  message: string
  /** 預設「刪除確認」；列表刪除可傳「警告」以維持既有 UI */
  title?: string
  successMessage?: string
  errorFallback?: string
  messageBoxOptions?: Partial<ElMessageBoxOptions>
  afterSuccess?: () => void | Promise<void>
  /** 可為 async：helper 會等它完成才回傳，避免「還在降級寫入」時就結束操作（L-093） */
  onError?: (err: unknown) => unknown
}

/**
 * @param run 刪除邏輯；回傳 false 表示業務上未刪除（不顯示成功 toast、不執行 afterSuccess）
 * @returns 使用者確認且刪除成功為 true；取消、run 回傳 false 或發生錯誤為 false
 */
export async function confirmAndDelete(
  run: () => Promise<boolean | void>,
  options: ConfirmAndDeleteOptions,
): Promise<boolean> {
  const {
    message,
    title = '刪除確認',
    successMessage = '刪除成功',
    errorFallback = '刪除失敗',
    messageBoxOptions,
    afterSuccess,
    onError,
  } = options

  try {
    await ElMessageBox.confirm(message, title, {
      ...defaultMessageBoxConfirmDeleteOptions(),
      ...messageBoxOptions,
    })
    const outcome = await run()
    if (outcome === false) {
      return false
    }
    ElMessage.success(successMessage)
    await afterSuccess?.()
    return true
  } catch (err: unknown) {
    if (err === 'cancel' || err === 'close') return false
    if (onError) {
      try {
        await onError(err)
      } catch (recoveryError: unknown) {
        // onError 自身失敗（例如降級寫本機也失敗）：改走預設錯誤回饋，避免 unhandled rejection
        showComposableApiErrorToast(recoveryError, errorFallback)
      }
    } else {
      showComposableApiErrorToast(err, errorFallback)
    }
    return false
  }
}
