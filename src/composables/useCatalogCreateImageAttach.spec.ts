import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import {
  useCatalogCreateImageAttach,
  type UseCatalogCreateImageAttachOptions,
  type UseCatalogCreateImageAttachReturn,
} from './useCatalogCreateImageAttach'

const mocks = vi.hoisted(() => ({ hasModule: vi.fn() }))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ hasModule: mocks.hasModule }),
}))

function setup(overrides: Partial<UseCatalogCreateImageAttachOptions> = {}): {
  state: UseCatalogCreateImageAttachReturn
  options: UseCatalogCreateImageAttachOptions & {
    uploadImage: ReturnType<typeof vi.fn>
    refresh: ReturnType<typeof vi.fn>
  }
} {
  const options = {
    moduleCode: SystemModuleCode.FOOD_LIB,
    isLocalCreate: () => false,
    uploadImage: vi.fn(async () => '/v1/files/public/a.png'),
    refresh: vi.fn(async () => undefined),
    ...overrides,
  }
  let captured: UseCatalogCreateImageAttachReturn | undefined
  mount(
    defineComponent({
      setup() {
        captured = useCatalogCreateImageAttach(options)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCatalogCreateImageAttach did not initialize')
  return { state: captured, options: options as never }
}

describe('useCatalogCreateImageAttach', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasModule.mockReturnValue(true)
  })

  it('上傳到 fork 指向的公開根項目，成功後重抓清單', async () => {
    const { state, options } = setup()
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    await state.attachImageToCreated({ id: 88, parent_id: 87 }, file)

    expect(options.uploadImage).toHaveBeenCalledWith(87, file)
    expect(options.refresh).toHaveBeenCalledTimes(1)
  })

  it('沒有 parent_id 時上傳到項目本身', async () => {
    const { state, options } = setup()
    await state.attachImageToCreated({ id: 88, parent_id: null }, new File(['x'], 'a.png'))
    expect(options.uploadImage).toHaveBeenCalledWith(88, expect.any(File))
  })

  it('上傳失敗不重抓清單', async () => {
    const { state, options } = setup({ uploadImage: vi.fn(async () => null) })
    await state.attachImageToCreated({ id: 88, parent_id: 87 }, new File(['x'], 'a.png'))
    expect(options.refresh).not.toHaveBeenCalled()
  })

  it('需同時有模組與 FILES 權限，且不是本機草稿建立，才能附圖', () => {
    expect(setup().state.canAttachImageOnCreate.value).toBe(true)
    expect(setup({ isLocalCreate: () => true }).state.canAttachImageOnCreate.value).toBe(false)

    mocks.hasModule.mockImplementation((code: SystemModuleCode) => code !== SystemModuleCode.FILES)
    expect(setup().state.canAttachImageOnCreate.value).toBe(false)
  })
})
