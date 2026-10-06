import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseItem } from '@/features/exercise-library/types'
import { resolveServerExercise } from './resolveServerExercise'

const mocks = vi.hoisted(() => ({ resolveOnlineExerciseId: vi.fn() }))

vi.mock('@/features/exercise-library/offline/pushQueue', () => ({
  resolveOnlineExerciseId: mocks.resolveOnlineExerciseId,
}))

const createExercise = (overrides: Partial<ExerciseItem> = {}): ExerciseItem => ({
  id: 7,
  client_uuid: 'uuid-7',
  name: '深蹲',
  part: '腿',
  exercise_type: null,
  description: null,
  image_url: null,
  is_public: true,
  creator_id: null,
  parent_id: null,
  updated_at: '2026-10-01T00:00:00Z',
  ...overrides,
})

describe('resolveServerExercise', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('公開動作的本機合成負數 id 會換成伺服器 id', async () => {
    mocks.resolveOnlineExerciseId.mockResolvedValue(42)

    const result = await resolveServerExercise(createExercise({ id: -123456 }))

    expect(mocks.resolveOnlineExerciseId).toHaveBeenCalledWith(-123456)
    expect(result).toMatchObject({ status: 'ok', exercise: { id: 42, is_public: true } })
  })

  it('尚未同步到伺服器的動作回 unsynced', async () => {
    mocks.resolveOnlineExerciseId.mockResolvedValue(null)

    expect(await resolveServerExercise(createExercise({ id: -5 }))).toEqual({ status: 'unsynced' })
  })

  it('自己 Fork 的動作改用公開來源的伺服器 id', async () => {
    mocks.resolveOnlineExerciseId.mockResolvedValue(9)

    const result = await resolveServerExercise(
      createExercise({ id: -8, is_public: false, parent_id: 9 }),
    )

    expect(mocks.resolveOnlineExerciseId).toHaveBeenCalledWith(9)
    expect(result).toMatchObject({ status: 'ok', exercise: { id: 9, is_public: true } })
  })

  it('沒有公開來源的私人動作原樣回傳，不查詢伺服器 id', async () => {
    const exercise = createExercise({ id: -3, is_public: false, parent_id: null })

    const result = await resolveServerExercise(exercise)

    expect(mocks.resolveOnlineExerciseId).not.toHaveBeenCalled()
    expect(result).toEqual({ status: 'ok', exercise })
  })
})
