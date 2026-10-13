import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { AppError } from '@/core/http/errors'
import { usePushNotifications } from '@/features/notification/composables/usePushNotifications'
import { authAPI } from '../api'
import type {
  LoginData,
  RegisterData,
  ResendVerificationData,
  TokenPayload,
  CompleteRegistrationData,
} from '../types'

/** Google OAuth 授權頁的合法來源；防止後端回應被竄改或遭 MITM 置換為釣魚網址 */
const GOOGLE_OAUTH_ORIGIN = 'https://accounts.google.com'

/** 完成註冊的結果：讓設定密碼頁決定是顯示成功、失效連結、無法再試的錯誤，或保留表單讓使用者重試 */
export type CompleteRegistrationResult =
  | { status: 'success' }
  /** 連結無效、已過期或已使用（401） */
  | { status: 'invalid-link'; message: string }
  /** 帳號或信箱已被使用等無法靠重試解決的拒絕（409） */
  | { status: 'rejected'; message: string }
  /** 密碼不符規則（422）、連線或伺服器暫時失敗：保留表單讓使用者修正或重試 */
  | { status: 'retryable'; message: string }

export interface UseAuthReturn {
  isLoading: Ref<boolean>
  login: (data: LoginData) => Promise<TokenPayload | null>
  register: (data: RegisterData) => Promise<boolean>
  completeRegistration: (data: CompleteRegistrationData) => Promise<CompleteRegistrationResult>
  resendVerification: (data: ResendVerificationData) => Promise<boolean>
  logout: () => Promise<void>
  googleLogin: () => Promise<void>
  googleCallback: (code: string, state: string) => Promise<TokenPayload | null>
}

export function useAuth(): UseAuthReturn {
  const isLoading = ref(false)
  const pushNotifications = usePushNotifications({ refreshOnMount: false })

  const login = async (data: LoginData) => {
    isLoading.value = true
    try {
      const res = await authAPI.login(data)
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '登入失敗')
        return null
      }
      ElMessage.success('登入成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '登入失敗')
      return null
    } finally {
      isLoading.value = false
    }
  }

  const logout = async () => {
    isLoading.value = true
    try {
      // 必須在 authAPI.logout() 清掉 Cookie 之前執行：取消訂閱要打的後端 API 需要目前這個帳號
      // 的登入憑證，登出後再打會變成未認證請求。只清這台裝置自己的訂閱，不影響同帳號的其他裝置。
      const pushSubscriptionCleared = await pushNotifications.disable({ showFeedback: false })
      if (!pushSubscriptionCleared) {
        try {
          await ElMessageBox.confirm(
            '目前無法確認本裝置的推播訂閱已清除。若仍有有效訂閱，登出後可能仍會收到推播通知。仍要登出嗎？',
            '推播訂閱尚未清除',
            {
              confirmButtonText: '仍要登出',
              cancelButtonText: '返回',
              type: 'warning',
            },
          )
        } catch (error: unknown) {
          if (error === 'cancel' || error === 'close') return
          showComposableApiErrorToast(error, '登出尚未完成，請稍後再試')
          return
        }
      }
      const res = await authAPI.logout()
      if (!res.result) {
        ElMessage.error(res.message || '登出尚未完成，請稍後再試')
        return
      }
      const authStore = useAuthStore()
      authStore.logout()
      ElMessage.success('已登出')
      window.location.href = '/login'
    } catch (error) {
      showComposableApiErrorToast(error, '登出尚未完成，請稍後再試')
    } finally {
      isLoading.value = false
    }
  }

  const register = async (data: RegisterData) => {
    isLoading.value = true
    try {
      const res = await authAPI.register(data)
      if (!res.result) {
        ElMessage.error(res.message || '註冊失敗')
        return false
      }
      // 成功提示由 RegisterView 的 ElMessageBox 負責，避免與 composable 重複 toast
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '註冊失敗')
      return false
    } finally {
      isLoading.value = false
    }
  }

  const completeRegistration = async (
    data: CompleteRegistrationData,
  ): Promise<CompleteRegistrationResult> => {
    isLoading.value = true
    try {
      const res = await authAPI.completeRegistration(data)
      if (!res.result) {
        console.warn(
          '[completeRegistration]',
          res.code ?? 'API_RESULT_FALSE',
          res.message ?? '完成註冊失敗',
        )
        return { status: 'retryable', message: res.message || '完成註冊失敗，請稍後再試' }
      }
      // 成功／失敗畫面由 CompleteRegistrationView 呈現，避免與 ElMessage 重複
      return { status: 'success' }
    } catch (error: unknown) {
      // 刻意不用 showComposableApiErrorToast：結果畫面由 CompleteRegistrationView 呈現，避免重複 toast
      if (!(error instanceof AppError)) {
        console.warn('[completeRegistration] 未預期錯誤', error)
        return { status: 'retryable', message: '完成註冊失敗，請稍後再試' }
      }
      console.warn('[completeRegistration]', error.code, error.message, { handled: error.handled })
      if (error.status === 401) return { status: 'invalid-link', message: error.message }
      if (error.status === 409) return { status: 'rejected', message: error.message }
      return { status: 'retryable', message: error.message }
    } finally {
      isLoading.value = false
    }
  }

  const resendVerification = async (data: ResendVerificationData) => {
    isLoading.value = true
    try {
      const res = await authAPI.resendVerification(data)
      if (!res.result) {
        ElMessage.error(res.message || '重新發送失敗')
        return false
      }
      // 成功後由 ResendVerificationView 顯示說明區塊，不再額外 toast
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '重新發送失敗')
      return false
    } finally {
      isLoading.value = false
    }
  }

  const googleLogin = async () => {
    isLoading.value = true
    try {
      const res = await authAPI.googleLogin()
      if (!res.result || !res.data) {
        ElMessage.error(res.message || 'Google 登入失敗')
        isLoading.value = false
        return
      }
      let authorizationOrigin = ''
      try {
        authorizationOrigin = new URL(res.data.authorization_url).origin
      } catch {
        authorizationOrigin = ''
      }

      if (authorizationOrigin !== GOOGLE_OAUTH_ORIGIN) {
        ElMessage.error('Google 登入失敗：驗證位址異常')
        isLoading.value = false
        return
      }

      sessionStorage.setItem('google_oauth_state', res.data.state)
      // 跳轉後頁面離開，isLoading 不需 finally 重設
      window.location.href = res.data.authorization_url
    } catch (error) {
      showComposableApiErrorToast(error, 'Google 登入失敗')
      isLoading.value = false
    }
  }

  const googleCallback = async (code: string, state: string): Promise<TokenPayload | null> => {
    isLoading.value = true
    try {
      const res = await authAPI.googleCallback({ code, state })
      if (!res.result || !res.data) {
        ElMessage.error(res.message || 'Google 登入驗證失敗')
        return null
      }
      ElMessage.success('登入成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, 'Google 登入驗證失敗')
      return null
    } finally {
      isLoading.value = false
    }
  }

  return {
    isLoading,
    login,
    register,
    completeRegistration,
    resendVerification,
    logout,
    googleLogin,
    googleCallback,
  }
}
