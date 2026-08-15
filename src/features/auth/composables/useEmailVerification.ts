import type { Ref } from 'vue'

import { useAuth } from './useAuth'

export type EmailVerificationStatus = 'loading' | 'success' | 'error'

export interface UseEmailVerificationReturn {
  status: Ref<EmailVerificationStatus>
  message: Ref<string>
  countdown: Ref<number>
}

export function useEmailVerification(): UseEmailVerificationReturn {
  const route = useRoute()
  const router = useRouter()
  const { verifyEmail } = useAuth()

  const guard = useAsyncGuard()
  const status = ref<EmailVerificationStatus>('loading')
  const message = ref('正在驗證您的信箱，請稍候...')
  const countdown = ref(5)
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

  const verifyToken = async (): Promise<void> => {
    const token = typeof route.query.token === 'string' ? route.query.token : undefined

    if (!token) {
      status.value = 'error'
      message.value = '無效的驗證連結：缺少驗證碼'
      return
    }

    const result = await guard.run(() => verifyEmail({ token }))
    if (!result.ok) return

    if (result.value) {
      status.value = 'success'
      message.value = '驗證成功，請至登入頁面登入'
      startCountdown()
    } else {
      status.value = 'error'
      message.value = '驗證失敗，連結可能已過期或伺服器發生錯誤'
    }
  }

  onMounted(() => {
    void verifyToken()
  })

  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })

  return {
    status,
    message,
    countdown,
  }
}
