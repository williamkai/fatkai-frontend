import type { ComputedRef, Ref } from 'vue'

import { UserRole } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useAuthStore } from '@/stores/auth'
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

export interface AdminUserEditForm {
  id: number
  role_id: number
  is_active: boolean
}

export interface UseAdminUserReturn {
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  userList: Ref<AdminUserItem[]>
  totalItems: Ref<number>
  queryParams: AdminUserQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  updateUserStatus: (
    user: AdminUserItem,
    data: UpdateAdminUserStatusData,
    options?: UpdateUserStatusOptions,
  ) => Promise<boolean>
  toggleUserActive: (user: AdminUserItem) => Promise<void>
  roleOptions: ComputedRef<{ label: string; value: number }[]>
  isLoadingRoles: Ref<boolean>
  showDialog: Ref<boolean>
  editForm: Ref<AdminUserEditForm | null>
  selfActionDisabledTitle: string
  isSelfUser: (user: AdminUserItem) => boolean
  openEdit: (user: AdminUserItem) => void
  handleToggleActive: (user: AdminUserItem) => Promise<void>
  submitAndClose: () => Promise<void>
}

export function useAdminUser(): UseAdminUserReturn {
  const authStore = useAuthStore()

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
    roles.value
      .filter((r) => r.name === UserRole.ADMIN || r.name === UserRole.USER)
      .map((r) => ({
        label: r.display_name || r.name,
        value: r.id,
      })),
  )
  let rolesFetchSequence = 0
  let isUnmounted = false
  const fetchRoles = async (): Promise<void> => {
    const requestId = ++rolesFetchSequence
    isLoadingRoles.value = true
    try {
      const res = await adminRoleAPI.list()
      if (isUnmounted || requestId !== rolesFetchSequence) return
      if (res.result) {
        roles.value = res.data
      }
    } catch (error) {
      if (isUnmounted || requestId !== rolesFetchSequence) return
      roles.value = []
      showComposableApiErrorToast(error, '載入角色清單失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (!isUnmounted && requestId === rolesFetchSequence) {
        isLoadingRoles.value = false
      }
    }
  }
  const isSaving = ref(false)
  const showDialog = ref(false)
  const editForm = ref<AdminUserEditForm | null>(null)
  const selfActionDisabledTitle = '不可對自己執行；請由其他管理員操作'

  const isSelfUser = (user: AdminUserItem): boolean => {
    const selfUuid = authStore.user?.user_uuid
    if (!selfUuid) return false
    return user.user_uuid === selfUuid
  }

  const updateUserStatus = async (
    user: AdminUserItem,
    data: UpdateAdminUserStatusData,
    options?: UpdateUserStatusOptions,
  ): Promise<boolean> => {
    if (isSaving.value) return false

    isSaving.value = true
    try {
      const response = await adminUserAPI.updateStatus(user.id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success(options?.successMessage ?? '更新成功')
      await fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const toggleUserActive = async (user: AdminUserItem): Promise<void> => {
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
      // ElMessageBox cancel/close/dismiss 都是 string，非 AppError，直接略過
      if (typeof error === 'string') return
      showComposableApiErrorToast(error, '操作失敗')
    }
  }

  const openEdit = (user: AdminUserItem): void => {
    if (isSelfUser(user)) return
    editForm.value = {
      id: user.id,
      role_id: user.role_id,
      is_active: user.is_active,
    }
    showDialog.value = true
  }

  const handleToggleActive = async (user: AdminUserItem): Promise<void> => {
    if (isSelfUser(user)) return
    await toggleUserActive(user)
  }

  const submitAndClose = async (): Promise<void> => {
    if (!editForm.value) return
    const targetUser = userList.value.find((u) => u.id === editForm.value!.id)
    if (!targetUser) return
    if (isSelfUser(targetUser)) return

    const isSuccess = await updateUserStatus(targetUser, {
      role_id: editForm.value.role_id,
      is_active: editForm.value.is_active,
    })
    if (isSuccess) {
      showDialog.value = false
    }
  }

  onMounted(() => {
    void Promise.all([fetchData(), fetchRoles()])
  })

  onUnmounted(() => {
    isUnmounted = true
    rolesFetchSequence += 1
  })

  return {
    isLoading,
    isSaving,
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
    showDialog,
    editForm,
    selfActionDisabledTitle,
    isSelfUser,
    openEdit,
    handleToggleActive,
    submitAndClose,
  }
}
