// --- 資料介面定義 ---

export interface UserInfo {
  username: string | null
  nickname: string | null
  role_name: string
  gender: string | null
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

export interface RefreshTokenInput {
  refresh_token?: string
}

export interface LoginData {
  username: string
  password: string
  turnstile_token: string
}

export interface RegisterData {
  username: string
  email: string
  password: string
  turnstile_token: string
}

export interface VerifyEmailData {
  token: string
}

export interface ResendVerificationData {
  email: string
  turnstile_token: string
}

export interface GoogleLoginUrlResponse {
  authorization_url: string
  state: string
}

export interface GoogleCallbackData {
  code: string
  state: string
}
