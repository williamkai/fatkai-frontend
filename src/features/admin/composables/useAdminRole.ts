import { AppError } from '@/core/errors'
import { adminRoleAPI } from '../api'
import type { CreateRoleData, RoleItem, UpdateRoleData } from '../types'

export function useAdminRole() {
  const roles = ref<RoleItem[]>([])
  const isLoading = ref(false)

  const fetchRoles = async () => {
    isLoading.value = true
    try {
      const res = await adminRoleAPI.list()
      if (res.result) roles.value = res.data
    } catch (error) {
      roles.value = [] // 發生錯誤時清空資料
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return // 404 靜默處理
        ElMessage.error('載入角色失敗')
      }
    } finally {
      isLoading.value = false
    }
  }

  const createRole = async (data: CreateRoleData) => {
    try {
      await adminRoleAPI.create(data)
      ElMessage.success('角色建立成功')
      await fetchRoles()
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('建立失敗')
      }
      return false
    }
  }

  const updateRole = async (id: number, data: UpdateRoleData) => {
    try {
      await adminRoleAPI.update(id, data)
      ElMessage.success('角色更新成功')
      await fetchRoles()
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
      return false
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
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('刪除失敗')
      }
    }
  }

  return { roles, isLoading, fetchRoles, createRole, updateRole, deleteRole }
}
