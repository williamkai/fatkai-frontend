import type { Ref } from 'vue'

import type { UseBaseListReturn } from '@/composables/useBaseList'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateLocationAPI } from '../api'
import type { CreateLocationData, InviteQueryParams, Location, UpdateLocationData } from '../types'

export interface UseDateLocationListReturn extends UseBaseListReturn<Location, InviteQueryParams> {
  isSaving: Ref<boolean>
  createLocation: (data: CreateLocationData) => Promise<Location | null>
  updateLocation: (id: number, data: UpdateLocationData) => Promise<Location | null>
}

function deleteConflictMessage(data: unknown): string {
  const rawInvites =
    typeof data === 'object' && data !== null && 'invites' in data ? data.invites : null
  const invites = Array.isArray(rawInvites)
    ? rawInvites.filter(
        (invite: unknown): invite is { id: number; title: string } =>
          typeof invite === 'object' &&
          invite !== null &&
          'id' in invite &&
          typeof invite.id === 'number' &&
          'title' in invite &&
          typeof invite.title === 'string' &&
          invite.title.trim().length > 0,
      )
    : []
  const titles = invites.slice(0, 3).map((invite: { title: string }): string => {
    const characters = Array.from(invite.title.trim())
    return characters.length > 40 ? `${characters.slice(0, 40).join('')}…` : characters.join('')
  })
  const remainder = invites.length > 3 ? `（另有 ${invites.length - 3} 個邀請）` : ''
  const summary = titles.length ? `：${titles.join('、')}${remainder}` : ''
  return `此地點仍是進行中邀請的候選地點${summary}。請先從這些邀請移除後再刪除`
}

export function useDateLocationList(): UseDateLocationListReturn {
  const base = useBaseList<Location, InviteQueryParams>(
    {
      ...dateLocationAPI,
      delete: async (id: number): Promise<ApiResponse<boolean>> => {
        const response = await dateLocationAPI.delete(id)
        if (!response.result && response.code === 'RES_CONFLICT') {
          throw new AppError({
            message: response.message || '刪除失敗',
            code: response.code,
            status: 409,
            handled: false,
            data: response.data,
          })
        }
        return response
      },
    },
    { page: 1, per_page: 20 },
  )
  const isSaving = ref(false)

  const handleDelete = (
    id: number,
    confirmMsg?: string,
    onError?: (err: unknown) => void,
  ): Promise<boolean> =>
    base.handleDelete(id, confirmMsg, (error: unknown): void => {
      if (error instanceof AppError && error.status === 409 && error.code === 'RES_CONFLICT') {
        ElMessage.warning(deleteConflictMessage(error.data))
      } else if (onError) {
        onError(error)
      } else {
        showComposableApiErrorToast(error, '刪除失敗')
      }
    })

  const createLocation = async (data: CreateLocationData): Promise<Location | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await dateLocationAPI.create(data)
      if (!res.result) {
        ElMessage.error(res.message || '新增失敗')
        return null
      }
      ElMessage.success('新增成功')
      await base.fetchData()
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '新增失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  const updateLocation = async (id: number, data: UpdateLocationData): Promise<Location | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await dateLocationAPI.update(id, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新失敗')
        return null
      }
      ElMessage.success('變更已儲存')
      await base.fetchData()
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => base.fetchData())

  return { ...base, handleDelete, isSaving, createLocation, updateLocation }
}
