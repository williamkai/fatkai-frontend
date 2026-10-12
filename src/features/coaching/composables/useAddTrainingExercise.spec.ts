import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { AppError } from '@/core/http/errors'
import type { ExerciseItem } from '@/features/exercise-library/types'
import { CatalogSyncDisabledError } from '@/offline/mirror/catalogSyncDisabledError'
import type { EditableContent } from '../types'
import { useAddTrainingExercise } from './useAddTrainingExercise'

const mocks = vi.hoisted(() => ({
  resolveServerExercise: vi.fn(),
  addExerciseToContent: vi.fn(),
  warning: vi.fn(),
  toast: vi.fn(),
}))
vi.mock('../utils/resolveServerExercise', () => ({
  resolveServerExercise: mocks.resolveServerExercise,
}))
vi.mock('../utils/trainingContent', () => ({ addExerciseToContent: mocks.addExerciseToContent }))
vi.mock('element-plus', () => ({ ElMessage: { warning: mocks.warning } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.toast }))

const exercise = { id: 5, name: '臥推' } as ExerciseItem
const content = { title: '', note: '', exercises: [] } as unknown as EditableContent

describe('useAddTrainingExercise', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('動作可加入時回傳 true', async () => {
    mocks.resolveServerExercise.mockResolvedValue({ status: 'ok', exercise })
    mocks.addExerciseToContent.mockReturnValue('added')
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(true)
  })

  it.each([
    ['private', '私人動作'],
    ['full', '課表最多'],
  ])('addExerciseToContent 回 %s 時提示並回傳 false', async (result, text) => {
    mocks.resolveServerExercise.mockResolvedValue({ status: 'ok', exercise })
    mocks.addExerciseToContent.mockReturnValue(result)
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining(text))
  })

  it('尚未同步的動作提示後回傳 false', async () => {
    mocks.resolveServerExercise.mockResolvedValue({ status: 'unsynced' })
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('尚未同步'))
  })

  it('S25：動作庫同步關閉時不拋出未處理 rejection，改為提示', async () => {
    mocks.resolveServerExercise.mockRejectedValue(
      new CatalogSyncDisabledError(SystemModuleCode.EXERCISE_LIB, '自訂動作'),
    )
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('自訂動作'))
  })

  it('S25：連不上伺服器時提示恢復連線', async () => {
    mocks.resolveServerExercise.mockRejectedValue(
      new AppError({ message: 'Network Error', code: 'UNKNOWN', status: 0, handled: false }),
    )
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('連不上伺服器'))
  })

  it('其他錯誤交給共用錯誤提示', async () => {
    const error = new Error('boom')
    mocks.resolveServerExercise.mockRejectedValue(error)
    await expect(useAddTrainingExercise().addExercise(content, exercise)).resolves.toBe(false)
    expect(mocks.toast).toHaveBeenCalledWith(error, '加入動作失敗')
  })
})
