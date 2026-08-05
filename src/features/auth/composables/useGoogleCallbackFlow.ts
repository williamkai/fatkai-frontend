import type { Ref } from 'vue'

import { ensureLocalMirrorOwnership } from '@/core/offline/localMirrorOwnership'
import { redirectAfterAuthLogin } from './redirectAfterAuthLogin'
import { useAuth } from './useAuth'

export interface UseGoogleCallbackFlowReturn {
  statusMessage: Ref<string>
  isError: Ref<boolean>
}

export function useGoogleCallbackFlow(): UseGoogleCallbackFlowReturn {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()
  const { googleCallback } = useAuth()

  const statusMessage = ref('正在完成 Google 登入…')
  const isError = ref(false)
  let redirectTimer: ReturnType<typeof setTimeout> | null = null
  let isUnmounted = false

  const scheduleLoginRedirect = (): void => {
    if (redirectTimer) clearTimeout(redirectTimer)
    redirectTimer = setTimeout(() => {
      void router.replace('/login')
    }, 2000)
  }

  /** route.query 的值可能是 string | null | (string|null)[]；只接受單一字串，其餘視為缺少參數 */
  const asSingleQueryString = (value: unknown): string | undefined =>
    typeof value === 'string' ? value : undefined

  onMounted(async () => {
    const code = asSingleQueryString(route.query.code)
    const state = asSingleQueryString(route.query.state)
    const savedState = sessionStorage.getItem('google_oauth_state')

    if (!code || !state) {
      isError.value = true
      statusMessage.value = '缺少必要參數，請重新嘗試登入'
      scheduleLoginRedirect()
      return
    }

    if (!savedState || state !== savedState) {
      isError.value = true
      statusMessage.value = 'OAuth state 驗證失敗，請重新嘗試登入'
      sessionStorage.removeItem('google_oauth_state')
      scheduleLoginRedirect()
      return
    }

    sessionStorage.removeItem('google_oauth_state')

    const data = await googleCallback(code, state)
    if (isUnmounted) return

    if (data) {
      // 換帳號清空必須先跑完，isLoggedIn 才能翻成 true——理由同 useLoginFlow.ts。
      await ensureLocalMirrorOwnership(data.user.user_uuid)
      authStore.loginSuccess(data)
      redirectAfterAuthLogin(data.user)
    } else {
      isError.value = true
      statusMessage.value = 'Google 登入失敗，請重新嘗試'
      scheduleLoginRedirect()
    }
  })

  onUnmounted(() => {
    isUnmounted = true
    if (redirectTimer) clearTimeout(redirectTimer)
  })

  return {
    statusMessage,
    isError,
  }
}
