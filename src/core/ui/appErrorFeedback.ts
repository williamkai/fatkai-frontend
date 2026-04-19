/**
 * Composable 內 catch 用的輕量回饋：當錯誤未經全域標記為已處理時，補上一則 toast。
 * 選項：`silentCodes` 略過特定錯誤碼；`variant` 可改為 warning（預設 error）。
 */
import { AppError, type ApiErrorCode } from '@/core/http/errors'

export interface ShowComposableApiErrorOptions {
  /** 不顯示 toast 的後端錯誤碼（例：列表空資料） */
  silentCodes?: readonly ApiErrorCode[]
  /** 預設 error；少數情境（如換證提示）用 warning */
  variant?: 'error' | 'warning'
}

/**
 * Composable catch 區塊用：僅在錯誤未經 handleError 全域處理時顯示訊息。
 * 優先使用 AppError.message，否則使用 fallbackMessage。
 *
 * @returns 是否已對使用者顯示 toast（true 表示已顯示）
 */
export function showComposableApiErrorToast(
  error: unknown,
  fallbackMessage: string,
  options?: ShowComposableApiErrorOptions,
): boolean {
  if (!(error instanceof AppError) || error.handled) {
    return false
  }
  const silent = options?.silentCodes?.includes(error.code as ApiErrorCode) ?? false
  if (silent) {
    return false
  }
  const msg = error.message?.trim() ? error.message : fallbackMessage
  const variant = options?.variant ?? 'error'
  if (variant === 'warning') {
    ElMessage.warning(msg)
  } else {
    ElMessage.error(msg)
  }
  return true
}
