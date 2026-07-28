import request from '@/core/http/request'
import type { AvailableModule, ModuleApplyResult, UpdateProfileData, UserDetail } from '../types'

export const userAPI = {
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
