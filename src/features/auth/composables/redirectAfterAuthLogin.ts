import type { UserInfo } from '../types'

/** 登入／OAuth 成功後依是否已填性別導向首頁或新手上路 */
export function redirectAfterAuthLogin(user: UserInfo): void {
  const router = useRouter()
  const hasGender = Boolean(user.gender?.trim())
  void router.push(hasGender ? { name: 'home' } : { name: 'OnboardingIntro' })
}
