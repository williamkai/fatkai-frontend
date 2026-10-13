import type { Ref } from 'vue'

/**
 * 財務金額隱私開關：全域共享，localStorage 持久化。
 * 任何顯示金額的元件都引入此 composable 即可統一控制。
 */
const STORAGE_KEY = 'finance_amount_hidden'

// 預設隱藏：只有明確設定為 'false' 才顯示
function readAmountHidden(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'false'
  } catch (error: unknown) {
    console.warn('無法讀取財務金額顯示偏好', error)
    return true
  }
}

const amountHidden = ref<boolean>(readAmountHidden())

export interface UseFinancePrivacyReturn {
  amountHidden: Ref<boolean>
  toggleAmountHidden: () => void
  maskAmount: (formatted: string) => string
}

export function useFinancePrivacy(): UseFinancePrivacyReturn {
  const toggleAmountHidden = (): void => {
    amountHidden.value = !amountHidden.value
    try {
      localStorage.setItem(STORAGE_KEY, String(amountHidden.value))
    } catch (error: unknown) {
      amountHidden.value = true
      console.warn('無法儲存財務金額顯示偏好', error)
    }
  }

  /** 將金額格式化字串根據隱藏狀態回傳顯示值 */
  const maskAmount = (formatted: string): string => (amountHidden.value ? '****' : formatted)

  return { amountHidden, toggleAmountHidden, maskAmount }
}
