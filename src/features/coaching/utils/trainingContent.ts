import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import type {
  EditableContent,
  EditableExercise,
  EditableSet,
  TrainingContentInput,
  TrainingContentLike,
  TrainingSetInput,
} from '../types'

let nextId = 1
const newId = (): number => nextId++

const DEFAULT_REPS = 8
const DEFAULT_WEIGHT = 10
const DEFAULT_RPE = 8
const DEFAULT_REST_SECONDS = 90

export const TRAINING_NOTE_MAX_LENGTH = 200
export const TRAINING_TITLE_MAX_LENGTH = 100

export function createEditableSet(previous?: EditableSet): EditableSet {
  return {
    _id: newId(),
    reps: previous?.reps ?? DEFAULT_REPS,
    weight: previous ? previous.weight : DEFAULT_WEIGHT,
    rpe: previous ? previous.rpe : DEFAULT_RPE,
    rest_seconds: previous ? previous.rest_seconds : DEFAULT_REST_SECONDS,
    note: '',
  }
}

export function emptyEditableContent(): EditableContent {
  return { title: '', note: '', exercises: [] }
}

export function countSets(content: EditableContent): number {
  return content.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)
}

/** 沒有標題、備註也沒有任何組數＝休息 */
export function isEmptyContent(content: EditableContent): boolean {
  return content.title.trim() === '' && content.note.trim() === '' && content.exercises.length === 0
}

/** 後端內容 → 編輯狀態：同一動作的各組歸在一起（依第一次出現的順序），保持組數順序 */
export function toEditableContent(content: TrainingContentLike): EditableContent {
  const groups = new Map<number, EditableExercise>()
  const sorted = [...content.sets].sort((a, b) => a.set_order - b.set_order)
  for (const set of sorted) {
    let group = groups.get(set.exercise_id)
    if (!group) {
      group = {
        _id: newId(),
        exercise_id: set.exercise_id,
        name: set.exercise_name ?? '（已刪除的動作）',
        part: set.exercise_part,
        image_url: set.exercise_image_url,
        unavailable: !set.exercise_available,
        sets: [],
      }
      groups.set(set.exercise_id, group)
    }
    group.sets.push({
      _id: newId(),
      reps: set.reps,
      weight: set.weight,
      rpe: set.rpe,
      rest_seconds: set.rest_seconds,
      note: set.note ?? '',
    })
  }
  return {
    title: content.title ?? '',
    note: content.note ?? '',
    exercises: [...groups.values()],
  }
}

function toSetInput(exerciseId: number, set: EditableSet): TrainingSetInput {
  return {
    exercise_id: exerciseId,
    reps: set.reps,
    weight: set.weight,
    rpe: set.rpe,
    rest_seconds: set.rest_seconds,
    note: set.note.trim() === '' ? null : set.note.trim(),
  }
}

/** 編輯狀態 → 後端輸入：空標題／備註送 null；組數依動作順序攤平 */
export function toContentInput(content: EditableContent): TrainingContentInput {
  return {
    title: content.title.trim() === '' ? null : content.title.trim(),
    note: content.note.trim() === '' ? null : content.note.trim(),
    sets: content.exercises.flatMap((exercise) =>
      exercise.sets.map((set) => toSetInput(exercise.exercise_id, set)),
    ),
  }
}

export interface PublicExerciseCandidate {
  id: number
  name: string
  part: string | null
  image_url?: string | null
  is_public: boolean
  parent_id: number | null
}

/**
 * 課表只能引用 Public Exercise：選到自己 Fork 過的動作時改用其公開來源（parent_id），
 * 沒有公開來源的純私人動作回傳 null，由呼叫端提示學員無法使用。
 */
export function resolvePublicExerciseId(exercise: PublicExerciseCandidate): number | null {
  if (exercise.is_public) return exercise.id
  return exercise.parent_id
}

export function addExerciseToContent(
  content: EditableContent,
  exercise: PublicExerciseCandidate,
): 'added' | 'private' | 'full' {
  const publicId = resolvePublicExerciseId(exercise)
  if (publicId === null) return 'private'
  if (countSets(content) >= WORKOUT_SETS_MAX_PER_SESSION) return 'full'
  content.exercises.push({
    _id: newId(),
    exercise_id: publicId,
    name: exercise.name,
    part: exercise.part,
    image_url: exercise.image_url ?? null,
    unavailable: false,
    sets: [createEditableSet()],
  })
  return 'added'
}

export function addSetToExercise(content: EditableContent, exerciseIndex: number): boolean {
  const exercise = content.exercises[exerciseIndex]
  if (!exercise || countSets(content) >= WORKOUT_SETS_MAX_PER_SESSION) return false
  exercise.sets.push(createEditableSet(exercise.sets[exercise.sets.length - 1]))
  return true
}

export function removeSetFromExercise(
  content: EditableContent,
  exerciseIndex: number,
  setIndex: number,
): void {
  const exercise = content.exercises[exerciseIndex]
  if (!exercise) return
  exercise.sets.splice(setIndex, 1)
  if (exercise.sets.length === 0) content.exercises.splice(exerciseIndex, 1)
}

export function hasUnavailableExercise(content: EditableContent): boolean {
  return content.exercises.some((exercise) => exercise.unavailable)
}
