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

  const register = async (data: RegisterData) => {
    isLoading.value = true
    try {
      await authAPI.register(data)
      ElMessage.success('註冊成功')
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
      ElMessage.success('信箱驗證成功')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('驗證失敗')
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
      ElMessage.success('驗證信已重新發送')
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
  }
}
