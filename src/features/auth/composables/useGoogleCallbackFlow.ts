import type { Ref } from 'vue'

import { ensureLocalMirrorOwnership } from '@/offline/storage/localMirrorOwnership'
import { abortLoginAfterCancelledAccountSwitch, confirmLocalDataWipe } from './accountSwitchGuard'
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
  const guard = useAsyncGuard()

  const statusMessage = ref('正在完成 Google 登入…')
  const isError = ref(false)
  let redirectTimer: ReturnType<typeof setTimeout> | null = null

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

    // 使用者在 Google 同意畫面取消（error=access_denied）或 Google 回報其他錯誤：不會帶 code
    const oauthError = asSingleQueryString(route.query.error)
    if (oauthError) {
      sessionStorage.removeItem('google_oauth_state')
      isError.value = true
      statusMessage.value =
        oauthError === 'access_denied' ? '已取消 Google 登入' : 'Google 登入失敗，請重新嘗試'
      scheduleLoginRedirect()
      return
    }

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

    const result = await guard.run(() => googleCallback(code, state))
    if (!result.ok) return
    const data = result.value

    if (data) {
      // 換帳號清空必須先跑完，isLoggedIn 才能翻成 true——理由同 useLoginFlow.ts。
      let ownership: Awaited<ReturnType<typeof ensureLocalMirrorOwnership>>
      try {
        ownership = await ensureLocalMirrorOwnership(data.user.user_uuid, confirmLocalDataWipe)
      } catch (error: unknown) {
        console.warn('[GoogleCallback] 無法準備本機資料', error)
        if (!guard.alive()) return
        isError.value = true
        statusMessage.value = '無法準備本機資料，請稍後重新登入'
        scheduleLoginRedirect()
        return
      }
      if (ownership === 'cancelled') {
        // 換帳號但使用者不願清掉前一位的本機資料：撤銷剛建立的 session，回登入頁
        const revoked = await abortLoginAfterCancelledAccountSwitch()
        if (!guard.alive()) return
        isError.value = true
        statusMessage.value = revoked
          ? '已取消登入，這台裝置上的資料保持不變'
          : '無法取消登入，請回到登入頁後重新登入'
        scheduleLoginRedirect()
        return
      }
      if (!guard.alive()) return
      authStore.loginSuccess(data)
      // 成功提示放在換帳號確認之後，避免先「登入成功」又接「已取消登入」
      ElMessage.success('登入成功')
      redirectAfterAuthLogin(data.user, true)
    } else {
      isError.value = true
      statusMessage.value = 'Google 登入失敗，請重新嘗試'
      scheduleLoginRedirect()
    }
  })

  onUnmounted(() => {
    if (redirectTimer) clearTimeout(redirectTimer)
  })

  return {
    statusMessage,
    isError,
  }
}
