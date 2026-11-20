import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserInfo } from '../types'
import {
  hasPendingShopCheckout,
  rememberPendingShopCheckout,
} from '@/core/utils/pendingShopCheckout'
import { redirectAfterAuthLogin } from './redirectAfterAuthLogin'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}))

vi.mock('@/router', () => ({
  default: {
    push: mocks.push,
    replace: mocks.replace,
  },
}))

function createUser(gender: string | null): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    nickname: '威廉',
    role_name: 'user',
    gender,
    active_modules: [],
  }
}

describe('redirectAfterAuthLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.push.mockResolvedValue(undefined)
    mocks.replace.mockResolvedValue(undefined)
  })

  afterEach(() => {
    window.sessionStorage.clear()
  })

  it('有等待處理的教練邀請 token 時導回邀請頁（優先於首頁與 onboarding）', () => {
    window.sessionStorage.setItem('coaching:join-token', 'tok-abc')

    redirectAfterAuthLogin(createUser('male'))
    redirectAfterAuthLogin(createUser(null))

    expect(mocks.push).toHaveBeenNthCalledWith(1, { path: '/coaching/join' })
    expect(mocks.push).toHaveBeenNthCalledWith(2, { path: '/coaching/join' })
  })

  it('基本資料已有性別時只以站內 route name 導向首頁', () => {
    redirectAfterAuthLogin(createUser('male'))

    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
  })

  it.each([false, true])('待結帳登入後返回結帳並清除旗標（replace=%s）', (replace): void => {
    rememberPendingShopCheckout()
    redirectAfterAuthLogin(createUser('male'), replace)
    expect(replace ? mocks.replace : mocks.push).toHaveBeenCalledWith({ path: '/shop/checkout' })
    expect(hasPendingShopCheckout()).toBe(false)
    redirectAfterAuthLogin(createUser('male'), replace)
    expect(replace ? mocks.replace : mocks.push).toHaveBeenLastCalledWith({ name: 'home' })
  })

  it.each([null, '', '   '])('性別缺漏（%s）保留待結帳旗標，先完成 onboarding', (gender): void => {
    rememberPendingShopCheckout()
    redirectAfterAuthLogin(createUser(gender))
    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingIntro' })
    expect(hasPendingShopCheckout()).toBe(true)
  })

  it('教練邀請優先於待結帳，結帳旗標尚不消費', (): void => {
    sessionStorage.setItem('coaching:join-token', 'token')
    rememberPendingShopCheckout()
    redirectAfterAuthLogin(createUser('male'))
    expect(mocks.push).toHaveBeenCalledWith({ path: '/coaching/join' })
    expect(hasPendingShopCheckout()).toBe(true)
  })

  it.each([null, '', '   '])('性別缺漏（%s）時導向 onboarding', (gender) => {
    redirectAfterAuthLogin(createUser(gender))

    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingIntro' })
  })

  it('導向失敗時記錄錯誤而非拋出未處理的 rejection', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new Error('navigation aborted')
    mocks.push.mockRejectedValueOnce(error)

    redirectAfterAuthLogin(createUser('male'))
    await Promise.resolve()
    await Promise.resolve()

    expect(consoleErrorSpy).toHaveBeenCalledWith('[redirectAfterAuthLogin] 導向失敗', error)
    consoleErrorSpy.mockRestore()
  })
  it('Google callback 導向以 replace 移除一次性 code 的歷史紀錄', () => {
    redirectAfterAuthLogin(createUser('male'), true)
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'home' })
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
