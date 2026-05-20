import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminRoleAPI } from '../api'
import type { CreateRoleData, RoleItem, UpdateRoleData } from '../types'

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
      roles.value = [] // 發生錯誤時清空資料
      showComposableApiErrorToast(error, '載入角色失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoading.value = false
    }
  }

  const createRole = async (data: CreateRoleData) => {
    isSaving.value = true
    try {
      await adminRoleAPI.create(data)
      ElMessage.success('角色建立成功')
      await fetchRoles()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '建立失敗')
      return false
    } finally {
      isSaving.value = false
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

  const deleteRole = async (id: number, name: string) => {
    try {
      await ElMessageBox.confirm(
        `確定要刪除角色「${name}」嗎？這可能影響該角色下的使用者。`,
        '嚴重警告',
        { type: 'error', confirmButtonText: '強制刪除', cancelButtonText: '取消' },
      )
      await adminRoleAPI.delete(id)
      ElMessage.success('刪除成功')
      await fetchRoles()
    } catch (error) {
      showComposableApiErrorToast(error, '刪除失敗')
    }
  }

  onMounted(() => {
    void fetchRoles()
  })

  return { roles, isLoading, isSaving, fetchRoles, createRole, updateRole, deleteRole }
}
