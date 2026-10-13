// --- 資料介面定義 ---

export interface UserInfo {
  id: number
  user_uuid: string
  username: string | null
  nickname: string | null
  role_name: string
  gender: string | null
  active_modules: string[]
}

/** 對應 ADR-0004：JWT 只透過 HttpOnly Cookie 傳遞，JSON body 只回 user */
export interface TokenPayload {
  user: UserInfo
}

/** 與後端 Token 同形；換證回傳含重新查 DB 後的 user */
export type RefreshPayload = TokenPayload

export interface RefreshTokenInput {
  refresh_token?: string
}

export interface LoginData {
  username: string
  password: string
  turnstile_token: string
}

/** 註冊請求只收帳號與信箱；密碼在信箱驗證成功後由本人於驗證連結頁設定（見 CompleteRegistrationData） */
export interface RegisterData {
  username: string
  email: string
  turnstile_token: string
}

/** 驗證信連結頁：token 與使用者本人設定的密碼 */
export interface CompleteRegistrationData {
  token: string
  password: string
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

// --- Cloudflare Turnstile：api.js 於執行期掛在 window.turnstile（精簡型別）---
export interface TurnstileRenderOptions {
  sitekey: string
  callback?: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
  theme?: 'light' | 'dark' | 'auto'
  size?: 'normal' | 'compact' | 'flexible'
}

export interface TurnstileInstance {
  render: (container: HTMLElement | string, options: TurnstileRenderOptions) => string
  remove: (widgetId: string) => void
  reset: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileInstance
  }
}
