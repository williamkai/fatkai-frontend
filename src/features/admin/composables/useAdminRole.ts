import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminRoleAPI } from '../api'
import type { RoleItem, UpdateRoleData } from '../types'

export function useAdminRole() {
  const roles = ref<RoleItem[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)

  const fetchRoles = async () => {
    isLoading.value = true
    try {
      const res = await adminRoleAPI.list()
      if (res.result) roles.value = res.data
    } catch (error) {
      roles.value = []
      showComposableApiErrorToast(error, '載入角色失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoading.value = false
    }
  }

  const updateRole = async (id: number, data: UpdateRoleData) => {
    isSaving.value = true
    try {
      await adminRoleAPI.update(id, data)
      ElMessage.success('角色更新成功')
      await fetchRoles()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => {
    void fetchRoles()
  })

  return { roles, isLoading, isSaving, fetchRoles, updateRole }
}
