import router from '@/router'
import type { UserInfo } from '../types'

/** 登入／OAuth 成功後依是否已填性別導向首頁或新手上路（勿在 await 後呼叫 useRouter） */
export function redirectAfterAuthLogin(user: UserInfo): void {
  const hasGender = Boolean(user.gender?.trim())
  router
    .push(hasGender ? { name: 'home' } : { name: 'OnboardingIntro' })
    .catch((error: unknown) => {
      console.error('[redirectAfterAuthLogin] 導向失敗', error)
    })
}
