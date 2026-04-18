/**
 * Composable 內 catch 用的輕量回饋：當錯誤未經全域標記為已處理時，補上一則 toast。
 */
import { AppError } from '@/core/errors'
import type { ApiErrorCode } from '@/core/errors'

export interface ShowComposableApiErrorOptions {
  /** 不顯示 toast 的後端錯誤碼（例：列表空資料） */
  silentCodes?: readonly ApiErrorCode[]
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
  ElMessage.error(msg)
  return true
}
