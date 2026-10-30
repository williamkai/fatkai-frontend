import type { FormInstance } from 'element-plus'
import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { ensureLocalMirrorOwnership } from '@/offline/storage/localMirrorOwnership'
import { abortLoginAfterCancelledAccountSwitch, confirmLocalDataWipe } from './accountSwitchGuard'
import type { LoginData } from '../types'
import { redirectAfterAuthLogin } from './redirectAfterAuthLogin'
import { useAuth } from './useAuth'

export interface UseLoginFlowReturn {
  isLoading: Ref<boolean>
  loginForm: { username: string; password: string }
  turnstileToken: Ref<string>
  submitLogin: (formRef: FormInstance | undefined, onTurnstileReset: () => void) => Promise<void>
  startGoogleLogin: () => void
}

export function useLoginFlow(): UseLoginFlowReturn {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()
  const { login, googleLogin, isLoading: isAuthLoading } = useAuth()
  // useAuth 的 loading 在 API resolve 就解除，但成功後還要等 owner 交接（可能清空本機資料庫）；
  // 這段期間也要維持送出中，否則按鈕恢復可點、可重複送出
  const isSubmitting = ref(false)
  const isLoading = computed(() => isAuthLoading.value || isSubmitting.value)
  const guard = useAsyncGuard()

  const loginForm = reactive({
    username: '',
    password: '',
  })
  const turnstileToken = ref('')

  onMounted(() => {
    if (route.query.expired === '1') {
      ElMessage.warning('登入已過期，請重新登入')
      void router.replace({ path: '/login', query: {} })
    }
  })

  const submitLogin = async (
    formRef: FormInstance | undefined,
    onTurnstileReset: () => void,
  ): Promise<void> => {
    if (isLoading.value || !formRef) return

    await formRef.validate(async (valid) => {
      if (!valid) return
      if (!turnstileToken.value) {
        ElMessage.warning('請先完成人機驗證')
        return
      }
      isSubmitting.value = true
      try {
        const payload: LoginData = {
          username: loginForm.username,
          password: loginForm.password,
          turnstile_token: turnstileToken.value,
        }

        const data = await login(payload)
        if (data) {
          // 換帳號清空必須先跑完，isLoggedIn 才能翻成 true——否則 useAppBootstrapSync.ts 的
          // watch(isLoggedIn) 會在 wipe 完成前就觸發背景同步，可能把舊使用者殘留的本機草稿
          // 推送到新登入的帳號。
          let ownership: Awaited<ReturnType<typeof ensureLocalMirrorOwnership>>
          try {
            ownership = await ensureLocalMirrorOwnership(data.user.user_uuid, confirmLocalDataWipe)
          } catch (error: unknown) {
            if (!guard.alive()) return
            showComposableApiErrorToast(error, '無法準備本機資料，請稍後重新登入')
            loginForm.password = ''
            turnstileToken.value = ''
            onTurnstileReset()
            return
          }
          if (ownership === 'cancelled') {
            // 換帳號但使用者不願清掉前一位的本機資料：撤銷剛建立的 session，留在登入頁
            await abortLoginAfterCancelledAccountSwitch()
            loginForm.password = ''
            turnstileToken.value = ''
            onTurnstileReset()
            return
          }
          // 元件可能在上面這段非同步清空跑完前就卸載（例如點了「還沒有帳號？點此註冊」導到別頁）；
          // 沒有這個判斷會在使用者已經離開登入頁後才強制把畫面導回登入後頁面。
          if (!guard.alive()) return
          authStore.loginSuccess(data)
          // 成功提示放在換帳號確認之後，避免先「登入成功」又接「已取消登入」
          ElMessage.success('登入成功')
          redirectAfterAuthLogin(data.user)
        } else {
          loginForm.password = ''
          onTurnstileReset()
        }
      } finally {
        isSubmitting.value = false
      }
    })
  }

  const startGoogleLogin = (): void => {
    void googleLogin()
  }

  return {
    isLoading,
    loginForm,
    turnstileToken,
    submitLogin,
    startGoogleLogin,
  }
}
