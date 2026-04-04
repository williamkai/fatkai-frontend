import { AppError } from '@/core/errors'
import { adminUserAPI } from '../api'
import type { AdminUserItem, AdminUserQueryParams, UpdateAdminUserStatusData } from '../types'

export function useAdminUser() {
  const {
    isLoading,
    list: userList,
    total: totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
  } = useBaseList<AdminUserItem, AdminUserQueryParams>(adminUserAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
  })

  const updateUserStatus = async (user: AdminUserItem, data: UpdateAdminUserStatusData) => {
    try {
      await adminUserAPI.updateStatus(user.id, data)
      ElMessage.success('更新成功')
      await fetchData()
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
      return false
    }
  }

  const toggleUserActive = async (user: AdminUserItem) => {
    const action = user.is_active ? '停權' : '啟用'
    try {
      await ElMessageBox.confirm(`確定要${action}帳號「${user.username}」嗎？`, '狀態變更', {
        type: 'warning',
        confirmButtonText: '確認',
        cancelButtonText: '取消',
      })
      await updateUserStatus(user, { is_active: !user.is_active })
      ElMessage.success(`已${action}該帳號`)
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('操作失敗')
      }
    }
  }

  return {
    isLoading,
    userList,
    totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    updateUserStatus,
    toggleUserActive,
  }
}
