import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrainingContentLike } from '../types'
import { useTemplateContentLoader } from './useTemplateContentLoader'

const mocks = vi.hoisted(() => ({ getById: vi.fn(), error: vi.fn(), feedback: vi.fn() }))
vi.mock('../api', () => ({ trainingTemplateAPI: { getById: mocks.getById } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))

describe('useTemplateContentLoader', () => {
  beforeEach(() => vi.clearAllMocks())

  it('依 id 載入獨立快照，編輯副本不會改到模板', async () => {
    const source: TrainingContentLike = {
      title: '推日',
      note: null,
      sets: [
        {
          set_order: 1,
          exercise_id: 10,
          exercise_name: '臥推',
          exercise_part: '胸',
          exercise_image_url: null,
          exercise_available: true,
          reps: 8,
          weight: 60,
          rpe: null,
          rest_seconds: 90,
          note: null,
        },
      ],
    }
    mocks.getById.mockResolvedValue({ result: true, data: source })
    const content = await useTemplateContentLoader().loadTemplateContent(3)
    expect(mocks.getById).toHaveBeenCalledWith(3)
    expect(content).toMatchObject({
      title: '推日',
      note: '',
      exercises: [
        { exercise_id: 10, name: '臥推', sets: [{ reps: 8, weight: 60, rest_seconds: 90 }] },
      ],
    })
    if (!content) throw new Error('Missing content')
    content.exercises[0]!.sets[0]!.weight = 70
    expect(source.sets[0]!.weight).toBe(60)
  })

  it.each([
    ['模板已刪除', '模板已刪除'],
    [undefined, '載入模板失敗'],
  ])('語意失敗回傳 null 並顯示單一錯誤：%s', async (message, expected) => {
    mocks.getById.mockResolvedValue({ result: false, message })
    expect(await useTemplateContentLoader().loadTemplateContent(3)).toBeNull()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(expected)
    expect(mocks.feedback).not.toHaveBeenCalled()
  })

  it('例外交由共用 feedback 處理，仍可重試', async () => {
    const error = new Error('offline')
    mocks.getById.mockRejectedValueOnce(error).mockResolvedValueOnce({
      result: true,
      data: { title: null, note: '休息', sets: [] },
    })
    const loader = useTemplateContentLoader()
    expect(await loader.loadTemplateContent(3)).toBeNull()
    expect(mocks.feedback).toHaveBeenCalledExactlyOnceWith(error, '載入模板失敗')
    expect(mocks.error).not.toHaveBeenCalled()
    expect(await loader.loadTemplateContent(3)).toMatchObject({ note: '休息', exercises: [] })
  })
})
