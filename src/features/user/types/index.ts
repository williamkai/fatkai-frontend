export interface UserProfile {
  nickname: string | null
  purpose: string | null
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null
  avatar_url: string | null
  carbs_ratio: number
  protein_ratio: number
  fat_ratio: number
}

export interface UserDetail {
  id: number
  user_uuid: string
  username: string
  email: string
  is_active: boolean
  role_name: string
  profile: UserProfile | null
}

export interface AvailableModule {
  code: string
  name: string
  description: string | null
  current_status: 'none' | 'pending' | 'active' | 'rejected'
}

export interface RegisterData {
  username: string
  email: string
  password: string
}

export interface UpdateProfileData {
  nickname?: string | null
  purpose?: string | null
  gender?: 'M' | 'F' | 'O' | null
  birthday?: string | null
  avatar_url?: string | null
  carbs_ratio?: number | null
  protein_ratio?: number | null
  fat_ratio?: number | null
}
