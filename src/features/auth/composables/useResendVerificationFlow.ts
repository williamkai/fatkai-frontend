import type { FormInstance } from 'element-plus'
import type { Ref } from 'vue'

import { useAuth } from './useAuth'

export interface UseResendVerificationFlowReturn {
  isLoading: Ref<boolean>
  isSent: Ref<boolean>
  form: { email: string }
  turnstileToken: Ref<string>
  submitResend: (formRef: FormInstance | undefined, onTurnstileReset: () => void) => Promise<void>
}

export function useResendVerificationFlow(): UseResendVerificationFlowReturn {
  const { resendVerification, isLoading } = useAuth()

  const form = reactive({ email: '' })
  const turnstileToken = ref('')
  const isSent = ref(false)

  const submitResend = async (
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

      const success = await resendVerification({
        email: form.email,
        turnstile_token: turnstileToken.value,
      })
      if (success) {
        isSent.value = true
      } else {
        onTurnstileReset()
      }
    })
  }

  return {
    isLoading,
    isSent,
    form,
    turnstileToken,
    submitResend,
  }
}
