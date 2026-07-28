import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserInfo } from '../types'
import { redirectAfterAuthLogin } from './redirectAfterAuthLogin'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock('@/router', () => ({
  default: {
    push: mocks.push,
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
  })

  it('基本資料已有性別時只以站內 route name 導向首頁', () => {
    redirectAfterAuthLogin(createUser('male'))

    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
  })

  it.each([null, '', '   '])('性別缺漏（%s）時導向 onboarding', (gender) => {
    redirectAfterAuthLogin(createUser(gender))

    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingIntro' })
  })
})
