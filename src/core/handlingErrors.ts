// src/utils/handlingErrors.ts
import type { ApiResponse } from '@/core/types'
import type { AxiosError } from 'axios'
import { ElMessage } from 'element-plus'

/**
 * 全域錯誤處理器
 * 負責將 API 錯誤轉換為 UI 提示 (ElMessage)
 */
export const handleError = (error: AxiosError<ApiResponse>) => {
  // 1. 網路層級錯誤 (斷網、伺服器掛掉)
  if (!error.response) {
    ElMessage.error('無法連線到伺服器，請檢查網路或稍後再試')
    return Promise.reject(error)
  }

  const { status, data } = error.response

  // 使用 ?. 確保安全存取
  const backendMessage = data?.message || '發生未預期的錯誤'
  const backendCode = data?.code

  // ★ Token 過期會在 request.ts 處理，這裡直接忽略，不彈窗
  if (backendCode === 'AUTH_TOKEN_EXPIRED') {
    return Promise.reject(error)
  }

  // 除錯用
  console.warn(`[API Error] ${status} | ${backendCode}`, data)

  // 根據狀態碼給予不同提示
  switch (status) {
    case 400:
      ElMessage.error(backendMessage)
      break
    case 401:
      ElMessage.error(backendMessage || '驗證失敗，請重新登入')
      break
    case 403:
      ElMessage.warning('權限不足，無法執行此操作')
      break
    case 404:
      ElMessage.error(backendMessage || '找不到請求的資源')
      break
    case 409:
      ElMessage.warning(backendMessage)
      break // 例如名稱重複
    case 422:
      ElMessage.warning('資料格式錯誤，請檢查輸入')
      break
    case 500:
      ElMessage.error('伺服器忙碌中，請稍後再試')
      break
    default:
      ElMessage.error(backendMessage)
  }

  return Promise.reject(error)
}
