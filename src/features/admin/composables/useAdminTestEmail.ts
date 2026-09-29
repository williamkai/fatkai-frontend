import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminTestEmailAPI } from '../api'
import type { TestEmailResult } from '../types'

export interface UseAdminTestEmailReturn {
  isSending: Ref<boolean>
  lastResult: Ref<TestEmailResult | null>
  sendTestEmail: (toEmail: string) => Promise<void>
}

export function useAdminTestEmail(): UseAdminTestEmailReturn {
  const isSending = ref(false)
  const lastResult = ref<TestEmailResult | null>(null)

  const sendTestEmail = async (toEmail: string): Promise<void> => {
    if (isSending.value) return

    const trimmed = toEmail.trim()
    if (!trimmed) {
      ElMessage.warning('請輸入收件信箱')
      return
    }

    isSending.value = true
    // 新一次寄送開始就清掉上次的成功結果，失敗時畫面才不會同時出現成功卡與錯誤提示
    lastResult.value = null
    try {
      const response = await adminTestEmailAPI.send({ to_email: trimmed })
      if (!response.result) {
        ElMessage.error(response.message || '測試信寄送失敗')
        return
      }
      lastResult.value = response.data
      ElMessage.success(`測試信已寄出至 ${response.data.to_email}`)
    } catch (error) {
      showComposableApiErrorToast(error, '測試信寄送失敗')
    } finally {
      isSending.value = false
    }
  }

  return {
    isSending,
    lastResult,
    sendTestEmail,
  }
}
