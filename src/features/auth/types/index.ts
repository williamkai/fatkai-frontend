// --- 資料介面定義 ---

export interface UserInfo {
  id: number
  user_uuid: string
  username: string
  nickname?: string | null
  role_name: string
  active_modules: string[]
}

export interface TokenPayload {
  access_token: string
  refresh_token: string
  token_type: string
  user: UserInfo
}

export interface RefreshPayload {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface LoginData {
  username: string
  password: string
}

export interface RefreshData {
  refresh_token: string
}
