import { describe, expect, it } from 'vitest'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import type { TrainingSet } from '../types'
import {
  addExerciseToContent,
  addSetToExercise,
  countSets,
  createEditableSet,
  emptyEditableContent,
  hasUnavailableExercise,
  isEmptyContent,
  removeSetFromExercise,
  resolvePublicExerciseId,
  toContentInput,
  toEditableContent,
} from './trainingContent'

function trainingSet(overrides: Partial<TrainingSet> = {}): TrainingSet {
  return {
    set_order: 1,
    exercise_id: 10,
    exercise_name: '臥推',
    exercise_part: '胸',
    exercise_image_url: null,
    exercise_available: true,
    reps: 8,
    weight: 60,
    rpe: null,
    rest_seconds: null,
    note: null,
    ...overrides,
  }
}

const benchPress = { id: 10, name: '臥推', part: '胸', is_public: true, parent_id: null }

describe('resolvePublicExerciseId', () => {
  it('公開動作直接用自己的 id', () => {
    expect(resolvePublicExerciseId(benchPress)).toBe(10)
  })

  it('自己 Fork 的動作改用公開來源；沒有公開來源的私人動作回傳 null', () => {
    expect(
      resolvePublicExerciseId({ ...benchPress, id: 99, is_public: false, parent_id: 10 }),
    ).toBe(10)
    expect(
      resolvePublicExerciseId({ ...benchPress, id: 99, is_public: false, parent_id: null }),
    ).toBeNull()
  })
})

describe('toEditableContent', () => {
  it('重新開啟課表時保留動作圖片，儲存時不將顯示用圖片送入組數 payload', () => {
    const content = toEditableContent({
      title: '推日',
      note: null,
      sets: [trainingSet({ exercise_image_url: '/v1/files/public/bench.png' })],
    })
    expect(content.exercises[0]?.image_url).toBe('/v1/files/public/bench.png')
    expect(toContentInput(content).sets?.[0]).not.toHaveProperty('image_url')
    expect(toContentInput(content).sets?.[0]).not.toHaveProperty('exercise_image_url')
  })

  it('依 set_order 排序，只合併相鄰的同一動作', () => {
    const content = toEditableContent({
      title: '推',
      note: null,
      sets: [
        trainingSet({ set_order: 3, exercise_id: 10, reps: 6 }),
        trainingSet({ set_order: 1, exercise_id: 10, reps: 8 }),
        trainingSet({ set_order: 2, exercise_id: 11, exercise_name: '肩推' }),
      ],
    })
    expect(content.title).toBe('推')
    expect(content.exercises.map((e) => e.exercise_id)).toEqual([10, 11, 10])
    expect(content.exercises[0]?.sets.map((s) => s.reps)).toEqual([8])
    expect(content.exercises[2]?.sets.map((s) => s.reps)).toEqual([6])
  })

  it('動作已被刪除時標示 unavailable', () => {
    const content = toEditableContent({
      title: null,
      note: null,
      sets: [trainingSet({ exercise_available: false, exercise_name: null })],
    })
    expect(hasUnavailableExercise(content)).toBe(true)
    expect(content.exercises[0]?.name).toBe('（已刪除的動作）')
  })
})

describe('toContentInput', () => {
  it('空白標題與備註送 null，組數依動作順序攤平', () => {
    const content = toEditableContent({
      title: null,
      note: null,
      sets: [
        trainingSet({ set_order: 1, exercise_id: 10 }),
        trainingSet({ set_order: 2, exercise_id: 11 }),
        trainingSet({ set_order: 3, exercise_id: 10 }),
      ],
    })
    content.title = '  '
    const input = toContentInput(content)
    expect(input.title).toBeNull()
    expect(input.note).toBeNull()
    // N32：A、B、A 儲存後仍保持原始組順序
    expect(input.sets?.map((s) => s.exercise_id)).toEqual([10, 11, 10])
  })

  it('組備註去除空白，空字串送 null', () => {
    const content = toEditableContent({ title: null, note: null, sets: [trainingSet()] })
    content.exercises[0]!.sets[0]!.note = ' 慢下 '
    expect(toContentInput(content).sets?.[0]?.note).toBe('慢下')
    content.exercises[0]!.sets[0]!.note = '  '
    expect(toContentInput(content).sets?.[0]?.note).toBeNull()
  })
})

describe('編輯操作', () => {
  it('選擇新動作時保留代表圖片，沒有圖片時保留 null 供畫面使用部位圖示', () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, { ...benchPress, image_url: '/v1/files/public/bench.png' })
    addExerciseToContent(content, benchPress)
    expect(content.exercises.map((exercise) => exercise.image_url)).toEqual([
      '/v1/files/public/bench.png',
      null,
    ])
  })

  it('新動作的目標有初始值，既有課表的空值不因新增一組被覆蓋', () => {
    const initial = createEditableSet()
    expect([initial.weight, initial.reps, initial.rpe, initial.rest_seconds]).toEqual([
      10, 8, 8, 90,
    ])
    const previous = { ...initial, weight: null, rpe: null, rest_seconds: null }
    const copied = createEditableSet(previous)
    expect([copied.weight, copied.rpe, copied.rest_seconds]).toEqual([null, null, null])
  })

  it('新增動作時預設一組；私人動作拒絕；超過組數上限拒絕', () => {
    const content = emptyEditableContent()
    expect(addExerciseToContent(content, benchPress)).toBe('added')
    expect(countSets(content)).toBe(1)
    expect(
      addExerciseToContent(content, { ...benchPress, id: 5, is_public: false, parent_id: null }),
    ).toBe('private')

    const full = emptyEditableContent()
    addExerciseToContent(full, benchPress)
    while (countSets(full) < WORKOUT_SETS_MAX_PER_SESSION) addSetToExercise(full, 0)
    expect(addExerciseToContent(full, benchPress)).toBe('full')
    expect(addSetToExercise(full, 0)).toBe(false)
  })

  it('新增一組沿用上一組的目標，備註不沿用', () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, benchPress)
    const first = content.exercises[0]!.sets[0]!
    first.weight = 60
    first.reps = 5
    first.note = '慢下'
    addSetToExercise(content, 0)
    const second = content.exercises[0]!.sets[1]!
    expect([second.weight, second.reps, second.note]).toEqual([60, 5, ''])
  })

  it('移除最後一組會連動作一起移除；空內容代表休息', () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, benchPress)
    expect(isEmptyContent(content)).toBe(false)
    removeSetFromExercise(content, 0, 0)
    expect(content.exercises).toEqual([])
    expect(isEmptyContent(content)).toBe(true)
  })
})
