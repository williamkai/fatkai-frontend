import type { components } from '@/core/types/generated/openapi'

/** 型別來自後端 OpenAPI；後端欄位異動時重新產生 openapi.d.ts，這裡會直接報錯 */
type Schemas = components['schemas']

export type CounterpartRead = Schemas['CounterpartRead']
export type InvitationPreview = Schemas['InvitationPreviewRead']
export type RelationshipSummary = Schemas['RelationshipSummaryRead']
export type RelationshipDetail = Schemas['RelationshipDetailRead']
export type RelationshipRole = Schemas['RelationshipRole']
export type RelationshipState = Schemas['RelationshipState']

export type Invitation = Schemas['InvitationRead']
export type InvitationCreated = Schemas['InvitationCreated']
export type InvitationStatus = Schemas['InvitationStatus']
export type TraineeWorkoutSession = Schemas['TraineeWorkoutSessionRead']
export type TraineeWorkoutSet = Schemas['TraineeWorkoutSetRead']

export type MyTraining = Schemas['MyTrainingRead']
export type MyTrainingDay = Schemas['MyTrainingDayRead']
export type MyTrainingEntry = Schemas['MyTrainingEntryRead']
export type TrainingSet = Schemas['TrainingSetRead']
// 教練草稿型別由 workout-log 持有（workout-log 匯入草稿時使用），此處 re-export 避免 features 互相循環
export type { WorkoutDraft, DraftSet } from '@/features/workout-log/types'
export type TrainingSource = MyTrainingEntry['source']

export interface RelationshipQueryParams {
  /** 以哪一方身分列出；不帶則兩個方向都列 */
  as?: RelationshipRole
  state?: RelationshipState
  page?: number
  per_page?: number
}

export interface MyTrainingQuery {
  /** 查某一天（YYYY-MM-DD，臺北曆日），預設今天；與 week_of 擇一 */
  date?: string
  /** 查該日所在的週（週一到週日） */
  week_of?: string
}

export interface WorkoutDraftQuery {
  relationship_id: number
  date?: string
  /** 直接取每週課表的某個星期（ISO，週一=1），忽略指定日期安排 */
  program_weekday?: number
}

export interface InvitationQueryParams {
  status?: InvitationStatus
  page?: number
  per_page?: number
}

export interface TraineeLogQueryParams {
  keyword?: string
  start_date?: string
  end_date?: string
  page?: number
  per_page?: number
}

// ── 課表（教練端）──────────────────────────────────────────────────────────

export type TrainingSetInput = Schemas['TrainingSetInput']
export type TrainingContentInput = Schemas['TrainingContentInput']
export type TemplateRead = Schemas['TemplateRead']
export type TemplateSummary = Schemas['TemplateSummaryRead']
export type TemplateCreateData = Schemas['TemplateCreate']
export type TemplateUpdateData = Schemas['TemplateUpdate']
export type ProgramRead = Schemas['ProgramRead']
export type ProgramDayInput = Schemas['ProgramDayInput']
export type ProgramReplaceData = Schemas['ProgramReplace']
export type ProgramPatchData = Schemas['ProgramPatch']
export type OverrideRead = Schemas['OverrideRead']
export type OverrideSummary = Schemas['OverrideSummaryRead']
export type OverrideCreateData = Schemas['OverrideCreate']
export type OverrideUpdateData = Schemas['OverrideUpdate']

export interface TemplateQueryParams {
  keyword?: string
  page?: number
  per_page?: number
}

export interface OverrideQueryParams {
  /** 只列出這個日期（含）之後的指定日期安排 */
  from_date?: string
  page?: number
  per_page?: number
}

/** 編輯器中的一組目標（輸入框狀態，空值用 null） */
export interface EditableSet {
  _id: number
  reps: number
  weight: number | null
  rpe: number | null
  rest_seconds: number | null
  note: string
}

/** 編輯器中的一個動作與其各組；exercise_id 一律是 Public Exercise */
export interface EditableExercise {
  _id: number
  exercise_id: number
  name: string
  part: string | null
  /** 僅供編輯器顯示與預覽，不包含在儲存課表的 payload。 */
  image_url: string | null
  /** 動作已被刪除或不可用：後端會拒絕儲存，需移除 */
  unavailable: boolean
  sets: EditableSet[]
}

export interface EditableContent {
  title: string
  note: string
  exercises: EditableExercise[]
}

/** 後端回傳的課表內容（模板、計畫某天、指定日期安排共用形狀） */
export interface TrainingContentLike {
  title: string | null
  note: string | null
  sets: TrainingSet[]
}
