export type PersonGender = 'M' | 'F' | 'O'

export type LifeGoalStatus = 'not_started' | 'in_progress' | 'done'

export interface LifeCalculatorPerson {
  id: number
  client_uuid: string
  relation_label: string
  birthday: string
  gender: PersonGender | null
  /** 手動覆寫的預計壽命（歲）；null 代表前端改用性別平均餘命預設值 */
  expected_age: number | null
  updated_at: string
}

export interface CreateLifeCalculatorPersonData {
  relation_label: string
  birthday: string
  gender?: PersonGender | null
  expected_age?: number | null
}

export interface UpdateLifeCalculatorPersonData {
  relation_label?: string
  birthday?: string
  gender?: PersonGender | null
  expected_age?: number | null
}

export interface LifeGoal {
  id: number
  client_uuid: string
  /** 綁定的追蹤對象ID，null 代表自己的通用目標 */
  person_id: number | null
  title: string
  target_date: string | null
  status: LifeGoalStatus
  note: string | null
  /** 量化目標總量（例如背 10000 個單字的 10000）；null 代表此目標不量化 */
  target_quantity: number | null
  current_quantity: number | null
  quantity_unit: string | null
  /** 卡片快速加減量的步進值 */
  quantity_step: number | null
  updated_at: string
}

export interface CreateLifeGoalData {
  person_id?: number | null
  title: string
  target_date?: string | null
  status?: LifeGoalStatus
  note?: string | null
  target_quantity?: number | null
  current_quantity?: number | null
  quantity_unit?: string | null
  quantity_step?: number | null
}

export interface UpdateLifeGoalData {
  person_id?: number | null
  title?: string
  target_date?: string | null
  status?: LifeGoalStatus
  note?: string | null
  target_quantity?: number | null
  current_quantity?: number | null
  quantity_unit?: string | null
  quantity_step?: number | null
}

export interface LifeGoalQueryParams {
  person_id?: number
  status?: LifeGoalStatus
  page?: number
  per_page?: number
}
