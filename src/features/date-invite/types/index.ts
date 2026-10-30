export type DateInviteTimePeriod = 'full_day' | 'morning' | 'afternoon' | 'evening'

export type DateInviteStatus = 'open' | 'finalized'

/** 任務風格：決定訪客端表單頁面的呈現方式與流程。cute 之後會走對話式分步流程。 */
export type DateInviteStyle = 'normal' | 'cute'

/**
 * style_extra 結構依 style 而定；後端完全不驗證內容（`dict[str, Any]` 純存純回傳）。
 * cute 風格用 DateInviteCuteStyleExtra，其餘風格目前沒有結構化型別，先當不透明物件處理。
 */
export type DateInviteStyleExtra = Record<string, unknown> | DateInviteCuteStyleExtra

// ── cute 風格：對話式分步流程 ──────────────────────────────
// 後端對 style_extra 完全不驗證內容，steps／action／導覽規則的正確性由前端自行負責。
// 視覺風格目前固定一種（粉色可愛系），不提供 theme 切換。
//
// step 是座標，不是陣列順序：主流程從 0 開始，0→1→2→...；
// 只有 step 0 有「拒絕」入口，按下去且有設定負數步驟時跳到 step -1（拒絕挽留分支），
// 分支內「答應」固定跳回 step 1（0 已經看過了），「拒絕」則往更負的 step 走，
// 直到某步驟 is_final_decline=true，或已無更負的 step（安全網，host 忘記設也不會卡死）。

/**
 * message：純顯示文字/圖片（兩者皆可選，可只有其中一個），按「下一步」前進
 * select_location／select_time：沿用既有的地點/時段選擇 UI，選完才能前進；
 *   select_location 可另外設定 note_prompt，讓訪客順便填一段文字（例如更想去的地方）
 * end：流程結束，顯示結語並觸發實際送出（沿用既有的 GuestResponseSubmitData）
 */
export type DateInviteCuteStepAction = 'message' | 'select_location' | 'select_time' | 'end'

/** 編輯器裡可讓 host 自己選的動作；'end' 是固定的結束語欄位，不開放選 */
export type DateInviteCuteMainStepAction = Exclude<DateInviteCuteStepAction, 'end'>

export interface DateInviteCuteStep {
  step: number
  action: DateInviteCuteStepAction
  text?: string
  image_url?: string
  /** 僅 step < 0（拒絕挽留分支）使用：此步驟「再拒絕一次」按鈕文字，預設「忍痛拒絕」 */
  decline_label?: string
  /** 僅 step < 0 使用：此步驟「答應繼續看下去」按鈕文字，預設「好吧，那就再看看」 */
  accept_label?: string
  /** 僅 step < 0 使用：true 時此步驟按下 decline_label 會真的送出拒絕，不再往更負的 step 走 */
  is_final_decline?: boolean
  /** 僅 action='select_location' 使用：有值時訪客端在選地點步驟下方多顯示一個文字輸入框，
   * 讓訪客填寫自己更想去的地方／補充說明；輸入內容會存進 GuestResponseSubmitData.message */
  note_prompt?: string
}

export interface DateInviteCuteStyleExtra {
  steps: DateInviteCuteStep[]
}

export type DateInviteGuestStatus = 'pending' | 'responded' | 'confirmed' | 'withdrawn'

export interface TimeSlot {
  date: string
  period: DateInviteTimePeriod
}

// ── 地點庫 ──────────────────────────────────────────────

export interface Location {
  id: number
  name: string
  address: string | null
  note: string | null
  image_url: string | null
  image_file_id: number | null
  map_url: string | null
}

export interface CreateLocationData {
  name: string
  address?: string | null
  note?: string | null
  image_url?: string | null
  image_file_id?: number | null
  map_url?: string | null
}

export interface UpdateLocationData {
  name?: string
  address?: string | null
  note?: string | null
  image_url?: string | null
  image_file_id?: number | null
  map_url?: string | null
}

/** 定案後只能修正快照圖片；其餘欄位凍結（後端 extra=forbid） */
export interface UpdateFinalizedLocationData {
  image_url?: string | null
  image_file_id?: number | null
}

// ── 約會邀請任務（Owner 端）──────────────────────────────

export interface InviteLocationInput {
  location_id: number
  custom_message?: string | null
}

export interface CreateInviteData {
  title: string
  /** 含 Z 或 UTC offset 的 ISO datetime；可赴約區間的曆日以 Asia/Taipei 為準。 */
  available_start_at: string
  available_end_at: string
  expires_at: string
  locations: InviteLocationInput[]
  style?: DateInviteStyle
  style_extra?: DateInviteStyleExtra | null
}

export interface UpdateInviteData {
  title?: string
  /** 有傳值時必須含 Z 或 UTC offset；後端會與未傳的既有區間端點合併驗證。 */
  available_start_at?: string
  available_end_at?: string
  expires_at?: string
  style?: DateInviteStyle
  style_extra?: DateInviteStyleExtra | null
}

export interface InviteLocationContentUpdate {
  /** 對應 InviteLocationRead.id，不是地點庫的 location_id */
  invite_location_id: number
  custom_message?: string | null
}

/**
 * 批次更新候選地點文案／順序；換地點本身或新增/移除候選地點不走這支。
 * locations／order 至少要帶一個；order 必須是此任務底下「全部」候選地點 id 的排列，
 * 不可缺漏、多餘或重複（後端會回 400），locations 則只需帶有改動文案的那幾筆即可。
 */
export interface UpdateInviteLocationsData {
  locations?: InviteLocationContentUpdate[]
  order?: number[]
}

export interface InviteLocationRead {
  id: number
  location: Location
  custom_message: string | null
  is_finalized: boolean
  sort_order: number
}

export interface GuestResponse {
  selected_location_id: number | null
  selected_time_slots: TimeSlot[] | null
  message: string | null
  submitted_at: string | null
}

export interface Guest {
  id: number
  token: string
  guest_label: string | null
  status: DateInviteGuestStatus
  created_at: string
  response: GuestResponse | null
}

export interface CreateGuestData {
  guest_label?: string | null
}

export interface Invite {
  id: number
  title: string
  status: DateInviteStatus
  available_start_at: string
  available_end_at: string
  expires_at: string
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
  style: DateInviteStyle
  style_extra: DateInviteStyleExtra | null
  locations: InviteLocationRead[]
  guests: Guest[]
  created_at: string
  updated_at: string
}

export interface InviteListItem {
  id: number
  title: string
  status: DateInviteStatus
  available_start_at: string
  available_end_at: string
  expires_at: string
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
  style: DateInviteStyle
  created_at: string
}

export interface InviteQueryParams {
  page?: number
  per_page?: number
}

export interface FinalizeData {
  location_id: number
  finalized_date: string
  finalized_period: DateInviteTimePeriod
}

// ── 訪客端（免登入，靠 token）──────────────────────────────

export type GuestView =
  | 'form'
  | 'finalized_rsvp'
  | 'finalized_confirmed'
  | 'withdrawn'
  | 'expired'
  | 'trip_recap'

/** 訪客端看到的地點：後端刻意不回 Host 私人的 note 與內部的 image_file_id（GuestLocationRead） */
export type GuestLocation = Pick<Location, 'id' | 'name' | 'address' | 'image_url' | 'map_url'>

export interface GuestInviteLocation {
  id: number
  location: GuestLocation
  custom_message: string | null
}

export interface GuestViewData {
  view: GuestView
  title: string | null
  style: DateInviteStyle | null
  style_extra: DateInviteStyleExtra | null
  available_start_at: string | null
  available_end_at: string | null
  locations: GuestInviteLocation[]
  selected_location_id: number | null
  selected_time_slots: TimeSlot[]
  message: string | null
  finalized_location: GuestLocation | null
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
}

export interface GuestResponseSubmitData {
  attending: boolean
  selected_location_id?: number | null
  selected_time_slots?: TimeSlot[]
  message?: string | null
}

export interface GuestRsvpData {
  attending: boolean
}
