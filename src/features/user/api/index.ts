import request from '@/core/http/request'
import type {
  AvailableModule,
  ModuleApplyResult,
  RegisterData,
  UpdateProfileData,
  UserDetail,
} from '../types'

export const userAPI = {
  register: (data: RegisterData) => {
    return request.post<UserDetail>('/v1/users/', data)
  },

  getMe: () => {
    return request.get<UserDetail>('/v1/users/me')
  },

  updateMe: (data: UpdateProfileData) => {
    return request.patch<UserDetail>('/v1/users/me', data)
  },

  getModules: () => {
    return request.get<AvailableModule[]>('/v1/users/modules')
  },

  applyModule: (moduleCode: string) => {
    return request.post<ModuleApplyResult>(`/v1/users/modules/${moduleCode}/apply`)
  },
}
