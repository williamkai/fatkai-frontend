import { ref } from 'vue'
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

  it('本機優先模式一律不能上傳，即使模組都已開通', () => {
    mocks.hasModule.mockReturnValue(true)
    const shouldUseLocalMirror = ref(true)

    const canUploadImage = useCatalogUploadPermission(
      SystemModuleCode.EXERCISE_LIB,
      shouldUseLocalMirror,
    )

    expect(canUploadImage.value).toBe(false)
  })

  it('線上模式且 feature 模組／FILES 都開通時可以上傳', () => {
    mocks.hasModule.mockReturnValue(true)
    const shouldUseLocalMirror = ref(false)

    const canUploadImage = useCatalogUploadPermission(
      SystemModuleCode.FOOD_LIB,
      shouldUseLocalMirror,
    )

    expect(canUploadImage.value).toBe(true)
    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.FOOD_LIB)
    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.FILES)
  })

  it('線上模式但缺 FILES 模組時不能上傳', () => {
    mocks.hasModule.mockImplementation(
      (code: SystemModuleCode) => code === SystemModuleCode.EXERCISE_LIB,
    )
    const shouldUseLocalMirror = ref(false)

    const canUploadImage = useCatalogUploadPermission(
      SystemModuleCode.EXERCISE_LIB,
      shouldUseLocalMirror,
    )

    expect(canUploadImage.value).toBe(false)
  })

  it('shouldUseLocalMirror 之後改變會反映到結果（保持響應式）', () => {
    mocks.hasModule.mockReturnValue(true)
    const shouldUseLocalMirror = ref(false)
    const canUploadImage = useCatalogUploadPermission(
      SystemModuleCode.EXERCISE_LIB,
      shouldUseLocalMirror,
    )

    expect(canUploadImage.value).toBe(true)
    shouldUseLocalMirror.value = true
    expect(canUploadImage.value).toBe(false)
  })
})
