/**
 * Composable 內 catch 用的輕量回饋：當錯誤未經全域標記為已處理時，補上一則 toast。
 * 選項：`silentCodes` 略過特定錯誤碼；`variant` 可改為 warning（預設 error）。
 */
import { AppError, isServerUnreachable, type ApiErrorCode } from '@/core/http/errors'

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
  const silent = options?.silentCodes?.includes(error.code) ?? false
  if (silent) {
    return false
  }
  // 連不上伺服器（完全沒回應／閘道回報不可用）且後端沒給結構化錯誤碼時，error.message 是 axios
  // 自己產生的未翻譯英文字串（如 "Network Error"）；這種情況一律改用呼叫端的中文備援訊息，
  // 不要把英文原文直接丟給使用者看（見「新增紀錄」等寫入路徑已各自處理過同一種情境的判斷條件）。
  const isRawNetworkMessage = isServerUnreachable(error) && error.code === 'UNKNOWN'
  const msg = !isRawNetworkMessage && error.message?.trim() ? error.message : fallbackMessage
  const variant = options?.variant ?? 'error'
  if (variant === 'warning') {
    ElMessage.warning(msg)
  } else {
    ElMessage.error(msg)
  }
  return true
}

/**
 * 非預期錯誤（例如 IndexedDB／Dexie reject 這類不是 AppError 的本機儲存錯誤）的回饋。
 * `showComposableApiErrorToast` 只處理 AppError，raw Error 會被完全忽略，使用者看不到任何失敗提示；
 * 這裡對非 AppError 一律顯示錯誤並記錄，AppError 則沿用既有的去重邏輯（L-011）。
 */
export function showUnexpectedErrorToast(error: unknown, fallbackMessage: string): void {
  if (error instanceof AppError) {
    showComposableApiErrorToast(error, fallbackMessage)
    return
  }
  console.error(fallbackMessage, error)
  ElMessage.error(`${fallbackMessage}（本機資料讀寫失敗，請稍後再試）`)
}
