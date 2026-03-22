// ==========================================
//  1. Response Interfaces
// ==========================================

export interface UserProfile {
  nickname: string | null
  purpose: string | null
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null // YYYY-MM-DD
  avatar_url: string | null
}

// 對應後端 UserRead
export interface UserDetail {
  id: number
  user_uuid: string
  username: string
  email: string
  is_active: boolean
  role_name: string
  profile: UserProfile | null
}

// 對應後端 AvailableModuleRead
export interface AvailableModule {
  code: string
  name: string
  description: string | null
  current_status: 'none' | 'pending' | 'active' | 'rejected'
}

// ==========================================
//  2. Input Interfaces
// ==========================================

// 對應後端 UserCreate
export interface RegisterData {
  username: string
  email: string
  password: string
}

// 對應後端 UserProfileUpdate
export interface UpdateProfileData {
  nickname?: string | null
  purpose?: string | null
  gender?: 'M' | 'F' | 'O' | null
  birthday?: string | null // YYYY-MM-DD
  avatar_url?: string | null
}
