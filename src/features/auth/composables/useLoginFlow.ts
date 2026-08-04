import type { FormInstance } from 'element-plus'
import type { Ref } from 'vue'

import { ensureLocalMirrorOwnership } from '@/core/offline/localMirrorOwnership'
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
  const { login, googleLogin, isLoading } = useAuth()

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

      const payload: LoginData = {
        username: loginForm.username,
        password: loginForm.password,
        turnstile_token: turnstileToken.value,
      }

      const data = await login(payload)
      if (data) {
        authStore.loginSuccess(data)
        await ensureLocalMirrorOwnership(data.user.user_uuid)
        redirectAfterAuthLogin(data.user)
      } else {
        loginForm.password = ''
        onTurnstileReset()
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
