import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useCatalogUploadPermission } from './useCatalogUploadPermission'

const mocks = vi.hoisted(() => ({
  hasModule: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ hasModule: mocks.hasModule }),
}))

describe('useCatalogUploadPermission', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('feature 模組／FILES 都開通時可以上傳', () => {
    mocks.hasModule.mockReturnValue(true)

    const canUploadImage = useCatalogUploadPermission(SystemModuleCode.FOOD_LIB)

    expect(canUploadImage.value).toBe(true)
    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.FOOD_LIB)
    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.FILES)
  })

  it('缺 FILES 模組時不能上傳', () => {
    mocks.hasModule.mockImplementation(
      (code: SystemModuleCode) => code === SystemModuleCode.EXERCISE_LIB,
    )

    const canUploadImage = useCatalogUploadPermission(SystemModuleCode.EXERCISE_LIB)

    expect(canUploadImage.value).toBe(false)
  })

  it('缺 feature 本身模組時不能上傳', () => {
    mocks.hasModule.mockImplementation((code: SystemModuleCode) => code === SystemModuleCode.FILES)

    const canUploadImage = useCatalogUploadPermission(SystemModuleCode.EXERCISE_LIB)

    expect(canUploadImage.value).toBe(false)
  })
})
