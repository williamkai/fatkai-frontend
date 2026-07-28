import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UpdateProfileData } from '../types'
import { userAPI } from './index'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('userAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getMe 與 updateMe 使用目前使用者 endpoint', () => {
    const payload: UpdateProfileData = {
      nickname: '威廉',
      birthday: null,
    }

    userAPI.getMe()
    userAPI.updateMe(payload)

    expect(mocks.get).toHaveBeenCalledWith('/v1/users/me')
    expect(mocks.patch).toHaveBeenCalledWith('/v1/users/me', payload)
  })

  it('getModules 取得可申請 Module 清單', () => {
    userAPI.getModules()

    expect(mocks.get).toHaveBeenCalledWith('/v1/users/modules')
  })

  it('applyModule 將 Module code 放入申請 endpoint', () => {
    userAPI.applyModule('DIET_LOG')

    expect(mocks.post).toHaveBeenCalledWith('/v1/users/modules/DIET_LOG/apply')
  })
})
