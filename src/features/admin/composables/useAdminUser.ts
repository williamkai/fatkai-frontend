import { AppError } from '@/core/errors'
import { adminRoleAPI, adminUserAPI } from '../api'
import type {
  AdminUserItem,
  AdminUserQueryParams,
  RoleItem,
  UpdateAdminUserStatusData,
} from '../types'

export interface UpdateUserStatusOptions {
  successMessage?: string
}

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

  const roles = ref<RoleItem[]>([])
  const isLoadingRoles = ref(false)
  const roleOptions = computed(() =>
    roles.value.map((r) => ({
      label: r.display_name || r.name,
      value: r.id,
    })),
  )
  const fetchRoles = async () => {
    isLoadingRoles.value = true
    try {
      const res = await adminRoleAPI.list()
      if (res.result) {
        roles.value = res.data
      }
    } catch (error) {
      roles.value = []
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入角色清單失敗')
      }
    } finally {
      isLoadingRoles.value = false
    }
  }
  const updateUserStatus = async (
    user: AdminUserItem,
    data: UpdateAdminUserStatusData,
    options?: UpdateUserStatusOptions,
  ) => {
    try {
      await adminUserAPI.updateStatus(user.id, data)
      ElMessage.success(options?.successMessage ?? '更新成功')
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
      await updateUserStatus(
        user,
        { is_active: !user.is_active },
        {
          successMessage: `已${action}該帳號`,
        },
      )
    } catch (error) {
      if (error === 'cancel') return
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('操作失敗')
      }
    }
  }
  onMounted(() => {
    void Promise.all([fetchData(), fetchRoles()])
  })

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
    roleOptions,
    isLoadingRoles,
  }
}
