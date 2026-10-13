import type { FormInstance } from 'element-plus'
import type { Ref } from 'vue'

import { useAuth } from './useAuth'

/**
 * form：等待使用者設定密碼；success：註冊完成；
 * invalid-link：連結缺少 token、無效、過期或已使用；rejected：帳號或信箱已被使用等，重試也無法解決
 */
export type CompleteRegistrationStatus = 'form' | 'success' | 'invalid-link' | 'rejected'

export interface UseCompleteRegistrationReturn {
  status: Ref<CompleteRegistrationStatus>
  /** invalid-link／rejected 的說明，以及 form 狀態下可重試錯誤（例如連線失敗）的提示 */
  message: Ref<string>
  isSubmitting: Ref<boolean>
  countdown: Ref<number>
  form: { password: string; confirmPassword: string }
  submit: (formRef: FormInstance | undefined) => Promise<void>
}

/**
 * 驗證信連結頁（S3）：信箱主人點連結後在這裡自行設定密碼，才建立帳號。
 * 密碼不在註冊時由發起人預先決定，避免他人以別人的 Email 預先建立「密碼由他設定」的帳號。
 */
export function useCompleteRegistration(): UseCompleteRegistrationReturn {
  const route = useRoute()
  const router = useRouter()
  const { completeRegistration } = useAuth()

  const guard = useAsyncGuard()
  const token = typeof route.query.token === 'string' ? route.query.token : undefined
  const status = ref<CompleteRegistrationStatus>(token ? 'form' : 'invalid-link')
  const message = ref(token ? '' : '無效的驗證連結：缺少驗證碼')
  const isSubmitting = ref(false)
  const countdown = ref(5)
  const form = reactive({ password: '', confirmPassword: '' })
  let timer: ReturnType<typeof setInterval> | null = null

  const startCountdown = (): void => {
    timer = setInterval(() => {
      countdown.value--
      if (countdown.value <= 0) {
        if (timer) clearInterval(timer)
        timer = null
        void router.push('/login')
      }
    }, 1000)
  }

  const submit = async (formRef: FormInstance | undefined): Promise<void> => {
    if (!token || isSubmitting.value || !formRef) return

    await formRef.validate(async (valid) => {
      if (!valid) return

      isSubmitting.value = true
      message.value = ''
      try {
        const result = await guard.run(() =>
          completeRegistration({ token, password: form.password }),
        )
        if (!result.ok) return

        const outcome = result.value
        if (outcome.status === 'success') {
          status.value = 'success'
          form.password = ''
          form.confirmPassword = ''
          startCountdown()
          return
        }
        if (outcome.status === 'invalid-link') {
          status.value = 'invalid-link'
          message.value = '驗證連結無效或已過期，請重新發送驗證信'
          return
        }
        if (outcome.status === 'rejected') {
          status.value = 'rejected'
          message.value = outcome.message
          return
        }
        // 可重試的失敗（密碼不符規則、連線或伺服器暫時失敗）：保留表單與已輸入的密碼
        message.value = outcome.message
      } finally {
        isSubmitting.value = false
      }
    })
  }

  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })

  return { status, message, isSubmitting, countdown, form, submit }
}
