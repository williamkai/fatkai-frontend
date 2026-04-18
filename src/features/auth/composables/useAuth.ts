import { AppError } from '@/core/errors'
import { authAPI } from '../api'
import type { LoginData, RegisterData, ResendVerificationData, VerifyEmailData } from '../types'

export function useAuth() {
  const isLoading = ref(false)

  const login = async (data: LoginData) => {
    isLoading.value = true
    try {
      const res = await authAPI.login(data)
      ElMessage.success('登入成功')
      return res.data
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('登入失敗')
      }
      return null
    } finally {
      isLoading.value = false
    }
  }

  const logout = async () => {
    isLoading.value = true
    try {
      // 呼叫後端清除 Cookie (需確認你的 authAPI 有定義這個)
      await authAPI.logout()
    } catch (error) {
      console.warn('後端登出失敗，仍清除前端狀態', error)
    } finally {
      const authStore = useAuthStore()
      authStore.logout()
      isLoading.value = false
      // 導回登入頁，確保乾淨狀態
      window.location.href = '/login'
    }
  }

  const register = async (data: RegisterData) => {
    isLoading.value = true
    try {
      await authAPI.register(data)
      // 成功提示由 RegisterView 的 ElMessageBox 負責，避免與 composable 重複 toast
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('註冊失敗')
      }
      return false
    } finally {
      isLoading.value = false
    }
  }

  const verifyEmail = async (data: VerifyEmailData) => {
    isLoading.value = true
    try {
      await authAPI.verifyEmail(data)
      // 成功／失敗畫面由 VerifyEmailView 呈現，避免與 ElMessage 重複
      return true
    } catch (error: unknown) {
      // 仍由頁面顯示統一錯誤文案；此處記錄供除錯，不吞例外資訊
      if (error instanceof AppError) {
        console.warn('[verifyEmail]', error.code, error.message, { handled: error.handled })
      } else {
        console.warn('[verifyEmail] 未預期錯誤', error)
      }
      return false
    } finally {
      isLoading.value = false
    }
  }

  const resendVerification = async (data: ResendVerificationData) => {
    isLoading.value = true
    try {
      await authAPI.resendVerification(data)
      // 成功後由 ResendVerificationView 顯示說明區塊，不再額外 toast
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('重新發送失敗')
      }
      return false
    } finally {
      isLoading.value = false
    }
  }

  return {
    isLoading,
    login,
    register,
    verifyEmail,
    resendVerification,
    logout,
  }
}
