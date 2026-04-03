import type { ApiResponse } from '@/core/types'
import type { AxiosError } from 'axios'

/**
 * 全域錯誤處理器
 * 負責將 API 錯誤轉換為 UI 提示 (ElMessage)
 */
export const handleError = (error: AxiosError<ApiResponse>): void => {
  if (!error.response) {
    ElMessageBox.alert('無法連線到伺服器，請確認網路狀態或稍後再試。', '連線失敗', {
      confirmButtonText: '我知道了',
      type: 'error',
      center: true,
      roundButton: true,
    }).catch(() => {}) // 避免 Console 報錯
    return
  }

  const { status, data } = error.response

  const backendMessage = data?.message || '發生未預期的錯誤'
  const backendCode = data?.code

  if (backendCode === 'AUTH_TOKEN_EXPIRED') {
    return
  }

  console.warn(`[API Error] ${status} | ${backendCode}`, data)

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
      break
    case 422:
      ElMessage.warning('資料格式錯誤，請檢查輸入')
      break
    case 500:
      ElMessage.error('伺服器忙碌中，請稍後再試')
      break
    default:
      ElMessage.error(backendMessage)
  }
}
