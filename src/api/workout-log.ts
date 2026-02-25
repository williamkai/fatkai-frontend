// src/api/workout-log.ts
import service from '@/utils/request'

// ==========================================
//  1. Response Interfaces (對應後端輸出結構)
// ==========================================

// [Inner] 動作快照資訊 (對應 WorkoutExerciseInfoSchema)
export interface WorkoutExerciseInfo {
  id: number
  name: string
  part: string
}

// [Inner] 單一訓練組 (對應 WorkoutSetData)
export interface WorkoutSetItem {
  id: number
  set_order: number
  weight: number
  reps: number
  rpe: number | null
  rest_seconds: number | null
  volume: number
  exercise_id: number
  exercise_name: string
  exercise_part: string
}

// [Main] 健身訓練紀錄 (對應 WorkoutLogData)
export interface WorkoutLogItem {
  id: number
  user_id: number
  title: string
  note: string | null
  start_time: string
  end_time: string | null
  summary?: Record<string, number | string | null>
  sets: WorkoutSetItem[] // 訓練組列表
}

// 分頁資訊 (通用結構)
export interface PaginationMeta {
  total: number
  pages: number
  per_page: number
  current_page: number
}

// 列表回傳結構 (對應 WorkoutLogListResponse 中的 data)
export interface WorkoutLogListPayload {
  items: WorkoutLogItem[]
  pagination: PaginationMeta
}

// ==========================================
//  2. Input Interfaces (對應後端輸入結構)
// ==========================================

// [Inner Input] 建立單一訓練組 (對應 WorkoutSetInput)
export interface CreateWorkoutSetData {
  exercise_id: number
  weight?: number // 預設 0
  reps?: number // 預設 0
  rpe?: number | null // 0-10
  rest_seconds?: number | null
}

// [Main Input] 建立紀錄 (對應 WorkoutLogCreateInput)
export interface CreateWorkoutLogData {
  title?: string // 預設 'Workout'
  note?: string
  start_time?: string // ISO String
  end_time?: string // ISO String
  sets: CreateWorkoutSetData[] // 必填，且至少一筆
}

// [Update Input] 更新紀錄 (對應 WorkoutLogUpdateInput)
export interface UpdateWorkoutLogData {
  title?: string
  note?: string
  start_time?: string
  end_time?: string
  // 若傳入 sets，代表要「整批替換」該次訓練的所有組數
  sets?: CreateWorkoutSetData[]
}

// 搜尋參數 (對應 WorkoutLogSearchQuery)
export interface WorkoutLogQueryParams {
  // 1. 改成選填 (因為搜尋模式下可能不傳日期)
  start_date?: string // YYYY-MM-DD
  end_date?: string // YYYY-MM-DD

  // 2. 新增關鍵字 (對應後端 keyword)
  keyword?: string

  page?: number
  per_page?: number
}

// ==========================================
//  3. API Functions
// ==========================================

export const workoutLogAPI = {
  /**
   * 建立健身紀錄
   * POST /v1/workout-logs/
   */
  create: (data: CreateWorkoutLogData) => {
    return service.post<WorkoutLogItem>('/v1/workout-logs/', data)
  },

  /**
   * 查詢區間健身紀錄
   * GET /v1/workout-logs/
   */
  list: (params: WorkoutLogQueryParams) => {
    return service.get<WorkoutLogListPayload>('/v1/workout-logs/', {
      params,
    })
  },

  /**
   * 更新健身紀錄 (包含修改標題或重設組數)
   * PATCH /v1/workout-logs/:id
   */
  update: (id: number, data: UpdateWorkoutLogData) => {
    return service.patch<WorkoutLogItem>(`/v1/workout-logs/${id}`, data)
  },

  /**
   * 刪除健身紀錄
   * DELETE /v1/workout-logs/:id
   */
  delete: (id: number) => {
    return service.delete<WorkoutLogItem>(`/v1/workout-logs/${id}`)
  },
}
