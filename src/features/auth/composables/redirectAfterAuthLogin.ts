import router from '@/router'
import { COACHING_JOIN_PATH, hasPendingJoinToken } from '@/core/utils/joinToken'
import { consumePendingShopCheckout, SHOP_CHECKOUT_PATH } from '@/core/utils/pendingShopCheckout'
import type { UserInfo } from '../types'

/** 登入／OAuth 成功後依是否已填性別導向首頁或新手上路（勿在 await 後呼叫 useRouter） */
export function redirectAfterAuthLogin(user: UserInfo, replace: boolean = false): void {
  const hasGender = Boolean(user.gender?.trim())
  // 先前從教練邀請連結過來才登入：導回邀請頁繼續（token 暫存在 sessionStorage）
  const target = hasPendingJoinToken()
    ? { path: COACHING_JOIN_PATH }
    : hasGender
      ? consumePendingShopCheckout()
        ? { path: SHOP_CHECKOUT_PATH }
        : { name: 'home' }
      : { name: 'OnboardingIntro' }
  const navigation = replace ? router.replace(target) : router.push(target)
  navigation.catch((error: unknown) => {
    console.error('[redirectAfterAuthLogin] 導向失敗', error)
  })
}
