import type { Ref } from 'vue'

import type { UseBaseListReturn } from '@/composables/useBaseList'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateLocationAPI } from '../api'
import type { CreateLocationData, InviteQueryParams, Location, UpdateLocationData } from '../types'

export interface UseDateLocationListReturn extends UseBaseListReturn<Location, InviteQueryParams> {
  isSaving: Ref<boolean>
  createLocation: (data: CreateLocationData) => Promise<Location | null>
  updateLocation: (id: number, data: UpdateLocationData) => Promise<Location | null>
}

export function useDateLocationList(): UseDateLocationListReturn {
  const base = useBaseList<Location, InviteQueryParams>(dateLocationAPI, { page: 1, per_page: 20 })
  const isSaving = ref(false)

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

  return { ...base, isSaving, createLocation, updateLocation }
}
