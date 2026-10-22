/**
 * Axios 錯誤之全域處理：轉成 Element Plus 訊息／對話框；與 `request` 攔截器搭配使用。
 */
import type { ApiResponse } from '@/core/types'
import type { AxiosError } from 'axios'

import { isPwaStandaloneNow } from '@/core/device/useIsPwaStandalone'
import { defaultMessageBoxAlertOptions } from '@/core/ui/messageBoxDefaults'

/** 模組維護提示的節流間隔：背景同步會連續打多支 API，同一段時間只提示一次 */
const MODULE_UNAVAILABLE_TOAST_INTERVAL_MS = 30_000
let lastModuleUnavailableToastAt = 0
/** 「連線失敗」對話框開啟中：並行請求同時失敗時只疊一個，避免使用者要逐個關閉 */
let isNetworkAlertOpen = false

// FINANCE_ACCOUNT_ARCHIVED：財務交易 composable 會跳確認對話框引導重新啟用帳戶，全域不再重複跳 toast；
// 沒有對話框可用的路徑仍由 showComposableApiErrorToast 補上單一 toast。
export const SILENT_CODES = [
  'RES_NOT_FOUND',
  'AUTH_TOKEN_EXPIRED',
  'AUTH_FAILED',
  'FINANCE_ACCOUNT_ARCHIVED',
] as const

type SilentCode = (typeof SILENT_CODES)[number]
/**
 * 全域錯誤處理器
 * 負責將 API 錯誤轉換為 UI 提示 (ElMessage)
 */
export const handleError = (error: AxiosError<ApiResponse>): boolean => {
  if (!error.response) {
    // PWA standalone 已支援離線降級：交給呼叫端（各 Cloud-Synced 模組）自己顯示「已存本機」提示，
    // 這裡不重複跳封鎖式對話框。一般瀏覽器分頁沒有本機 fallback，維持既有的明確告知。
    if (isPwaStandaloneNow()) {
      return false
    }
    if (isNetworkAlertOpen) return true
    isNetworkAlertOpen = true
    ElMessageBox.alert('無法連線到伺服器，請確認網路狀態或稍後再試。', '連線失敗', {
      type: 'error',
      ...defaultMessageBoxAlertOptions(),
    })
      .catch(() => {})
      .finally(() => {
        isNetworkAlertOpen = false
      })
    return true
  }

  const { status, data } = error.response
  const backendMessage = data?.message || '發生未預期的錯誤'
  const backendCode = data?.code

  if (backendCode && SILENT_CODES.includes(backendCode as SilentCode)) {
    return false
  }

  console.warn(`[API Error] ${status} | ${backendCode}`)

  switch (backendCode) {
    case 'AUTH_ACCESS_DENIED':
      ElMessage.warning('權限不足，無法執行此操作')
      break
    case 'RES_CONFLICT':
    case 'USER_CONFLICT':
      ElMessage.warning(backendMessage)
      break
    case 'BIZ_RULE_VIOLATION':
      ElMessage.error(backendMessage)
      break
    case 'VALIDATION_ERROR':
      ElMessage.warning('資料格式錯誤，請檢查輸入')
      break
    case 'RATE_LIMIT_EXCEEDED':
      ElMessage.warning(backendMessage || '操作過於頻繁，請稍後再試')
      break
    case 'MODULE_UNAVAILABLE': {
      const now = Date.now()
      if (now - lastModuleUnavailableToastAt >= MODULE_UNAVAILABLE_TOAST_INTERVAL_MS) {
        lastModuleUnavailableToastAt = now
        ElMessage.warning(backendMessage)
      }
      break
    }
    case 'AUTH_LOGOUT_REVOCATION_FAILED':
    case 'SYS_UNAVAILABLE':
      ElMessage.error(backendMessage)
      break
    case 'SYS_EMAIL_SEND_FAILED':
      ElMessage.error(backendMessage)
      break
    case 'DB_ERROR':
    case 'SYS_ROLE_MISSING':
    case 'SYS_EXTERNAL_SERVICE_ERROR':
      ElMessage.error('伺服器忙碌中，請稍後再試')
      break
    default:
      ElMessage.error(backendMessage)
  }

  return true
}
