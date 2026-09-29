import type { FormInstance } from 'element-plus'
import type { Ref } from 'vue'

import type { RegisterData } from '../types'
import { useAuth } from './useAuth'

export interface UseRegistrationFlowReturn {
  isLoading: Ref<boolean>
  registerForm: {
    username: string
    email: string
    password: string
    confirmPassword: string
  }
  turnstileToken: Ref<string>
  submitRegister: (formRef: FormInstance | undefined, onTurnstileReset: () => void) => Promise<void>
}

export function useRegistrationFlow(): UseRegistrationFlowReturn {
  const router = useRouter()
  const { register, isLoading } = useAuth()

  const registerForm = reactive({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const turnstileToken = ref('')

  const submitRegister = async (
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

      const submitData: RegisterData = {
        username: registerForm.username,
        email: registerForm.email,
        password: registerForm.password,
        turnstile_token: turnstileToken.value,
      }

      const success = await register(submitData)
      if (success) {
        await ElMessageBox.alert(
          '我們已經發送了一封驗證信到您的電子信箱，請點擊信中的連結來開通您的帳號。',
          '🎉 註冊成功',
          {
            confirmButtonText: '我知道了，前往登入頁',
            type: 'success',
            center: true,
            roundButton: true,
          },
        )
          // Dialog 也可以用 X／Esc／點遮罩關閉（reject）：註冊已經成功，不論怎麼關閉都要前往登入頁
          .catch(() => undefined)
        void router.push('/login')
      } else {
        registerForm.password = ''
        registerForm.confirmPassword = ''
        onTurnstileReset()
      }
    })
  }

  return {
    isLoading,
    registerForm,
    turnstileToken,
    submitRegister,
  }
}
