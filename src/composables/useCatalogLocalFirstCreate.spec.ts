import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import type { CatalogOnlineFirstResult } from '@/offline/mirror/createCatalogOfflineStack'
import {
  useCatalogLocalFirstCreate,
  type CatalogLocalFirstRecord,
  type UseCatalogLocalFirstCreateReturn,
} from './useCatalogLocalFirstCreate'

interface TestInput {
  name: string
}

const mocks = vi.hoisted(() => ({
  mode: { value: 'synced' as string },
  isOnline: { value: true },
  server: { isServerAvailable: true, markServerUnavailable: vi.fn() },
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ mode: mocks.mode }),
}))

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: mocks.isOnline }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => mocks.server,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.messageSuccess,
    warning: mocks.messageWarning,
    error: mocks.messageError,
  },
}))

function record(overrides: Partial<CatalogLocalFirstRecord> = {}): CatalogLocalFirstRecord {
  return { clientUuid: 'uuid-new', serverId: 88, parentId: 87, ...overrides }
}

function setup() {
  const deps = {
    createOffline: vi.fn(async (): Promise<CatalogLocalFirstRecord> => record({ serverId: null })),
    createOnlineFirst: vi.fn(
      async (): Promise<CatalogOnlineFirstResult<CatalogLocalFirstRecord>> => ({
        status: 'synced',
        record: record(),
      }),
    ),
    uploadImage: vi.fn(async (): Promise<string | null> => 'https://cdn.example/a.png'),
    updateImageUrl: vi.fn(async () => undefined),
  }
  let captured: UseCatalogLocalFirstCreateReturn<TestInput> | undefined
  mount(
    defineComponent({
      setup() {
        captured = useCatalogLocalFirstCreate<CatalogLocalFirstRecord, TestInput>({
          moduleCode: SystemModuleCode.FOOD_LIB,
          itemLabel: '食物',
          ...deps,
        })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCatalogLocalFirstCreate did not initialize')
  return { state: captured, deps }
}

const FILE = new File(['x'], 'a.png', { type: 'image/png' })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.mode.value = 'synced'
  mocks.isOnline.value = true
  mocks.server.isServerAvailable = true
})

describe('useCatalogLocalFirstCreate', () => {
  it('模組已同步、在線且伺服器可用時才會先打 API', () => {
    const { state } = setup()
    expect(state.canCreateOnline.value).toBe(true)

    mocks.isOnline.value = false
    expect(setup().state.canCreateOnline.value).toBe(false)

    mocks.isOnline.value = true
    mocks.server.isServerAvailable = false
    expect(setup().state.canCreateOnline.value).toBe(false)

    mocks.server.isServerAvailable = true
    mocks.mode.value = 'local_only_by_choice'
    expect(setup().state.canCreateOnline.value).toBe(false)
  })

  it('不能先打 API 時直接存本機草稿', async () => {
    mocks.isOnline.value = false
    const { state, deps } = setup()

    expect(await state.createLocalFirst({ name: '雞胸肉' })).toBe(true)

    expect(deps.createOffline).toHaveBeenCalledWith({ name: '雞胸肉' })
    expect(deps.createOnlineFirst).not.toHaveBeenCalled()
    expect(mocks.messageSuccess).toHaveBeenCalledWith('食物已新增（本機儲存，未同步）')
  })

  it('線上建立成功：圖片上傳到公開根項目，url patch 回自己那一列', async () => {
    const { state, deps } = setup()

    expect(await state.createLocalFirst({ name: '雞胸肉' }, FILE)).toBe(true)

    expect(mocks.messageSuccess).toHaveBeenCalledWith('食物已新增')
    expect(deps.uploadImage).toHaveBeenCalledWith(87, FILE)
    expect(deps.updateImageUrl).toHaveBeenCalledWith('uuid-new', 'https://cdn.example/a.png')
  })

  it('L-077：圖片已上傳成功但本機鏡像更新失敗：建立仍回傳 true，不拋出，提示並記錄警告', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, deps } = setup()
    deps.updateImageUrl.mockRejectedValueOnce(new Error('QuotaExceededError'))

    await expect(state.createLocalFirst({ name: '雞胸肉' }, FILE)).resolves.toBe(true)

    expect(mocks.messageWarning).toHaveBeenCalledWith(expect.stringContaining('本機'))
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('沒有公開根項目（parentId 為 null）時上傳到自己', async () => {
    const { state, deps } = setup()
    deps.createOnlineFirst.mockResolvedValue({
      status: 'synced',
      record: record({ parentId: null }),
    })

    await state.createLocalFirst({ name: '雞胸肉' }, FILE)

    expect(deps.uploadImage).toHaveBeenCalledWith(88, FILE)
  })

  it('圖片上傳失敗仍視為新增成功，不 patch 本機鏡像', async () => {
    const { state, deps } = setup()
    deps.uploadImage.mockResolvedValue(null)

    expect(await state.createLocalFirst({ name: '雞胸肉' }, FILE)).toBe(true)
    expect(deps.updateImageUrl).not.toHaveBeenCalled()
  })

  it('連不上伺服器改存草稿：標記伺服器不可用，有選圖時明講圖片未上傳', async () => {
    const { state, deps } = setup()
    deps.createOnlineFirst.mockResolvedValue({
      status: 'draft',
      record: record({ serverId: null }),
    })

    expect(await state.createLocalFirst({ name: '雞胸肉' }, FILE)).toBe(true)

    expect(mocks.server.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(deps.uploadImage).not.toHaveBeenCalled()
    expect(mocks.messageWarning).toHaveBeenCalledWith(expect.stringContaining('圖片未上傳'))
  })

  it('連不上伺服器且沒選圖時，提示不提圖片', async () => {
    const { state, deps } = setup()
    deps.createOnlineFirst.mockResolvedValue({
      status: 'draft',
      record: record({ serverId: null }),
    })

    await state.createLocalFirst({ name: '雞胸肉' })

    expect(mocks.messageWarning).toHaveBeenCalledWith(expect.not.stringContaining('圖片'))
  })

  it('伺服器拒絕：回傳 false、不上傳；未經全域處理的錯誤補一則提示', async () => {
    const { state, deps } = setup()
    deps.createOnlineFirst.mockResolvedValue({
      status: 'rejected',
      error: new AppError({ message: '名稱重複', code: 'UNKNOWN', status: 200, handled: false }),
    })

    expect(await state.createLocalFirst({ name: '雞胸肉' }, FILE)).toBe(false)

    expect(deps.uploadImage).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('名稱重複')
    expect(mocks.messageSuccess).not.toHaveBeenCalled()
  })

  it('伺服器拒絕且全域已提示過（handled）時不重複跳訊息', async () => {
    const { state, deps } = setup()
    deps.createOnlineFirst.mockResolvedValue({
      status: 'rejected',
      error: new AppError({ message: 'x', code: 'VALIDATION_ERROR', status: 422, handled: true }),
    })

    expect(await state.createLocalFirst({ name: '雞胸肉' })).toBe(false)
    expect(mocks.messageError).not.toHaveBeenCalled()
  })
})
