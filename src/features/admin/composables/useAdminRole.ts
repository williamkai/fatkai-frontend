import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminRoleAPI } from '../api'
import type { RoleItem, UpdateRoleData } from '../types'

export interface AdminRoleEditForm {
  id: number
  name: string
  display_name: string
}

export interface UseAdminRoleReturn {
  roles: Ref<RoleItem[]>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  showDialog: Ref<boolean>
  form: AdminRoleEditForm
  fetchRoles: () => Promise<void>
  updateRole: (id: number, data: UpdateRoleData) => Promise<boolean>
  openEdit: (item: RoleItem) => void
  submitAndClose: () => Promise<void>
}

export function useAdminRole(): UseAdminRoleReturn {
  const roles = ref<RoleItem[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)
  const showDialog = ref(false)
  const form = reactive<AdminRoleEditForm>({
    id: 0,
    name: '',
    display_name: '',
  })
  let fetchGen = 0

  const fetchRoles = async (): Promise<void> => {
    const gen = ++fetchGen
    isLoading.value = true
    try {
      const res = await adminRoleAPI.list()
      if (gen !== fetchGen) return
      if (res.result) roles.value = res.data
    } catch (error) {
      if (gen !== fetchGen) return
      roles.value = []
      showComposableApiErrorToast(error, '載入角色失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (gen === fetchGen) isLoading.value = false
    }
  }

  const updateRole = async (id: number, data: UpdateRoleData): Promise<boolean> => {
    if (isSaving.value) return false

    isSaving.value = true
    try {
      const response = await adminRoleAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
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

  const openEdit = (item: RoleItem): void => {
    form.id = item.id
    form.name = item.name
    form.display_name = item.display_name
    showDialog.value = true
  }

  const submitAndClose = async (): Promise<void> => {
    const displayName = form.display_name.trim()
    if (!displayName) {
      ElMessage.warning('請填寫顯示名稱')
      return
    }
    const isSuccess = await updateRole(form.id, {
      display_name: displayName,
    })
    if (isSuccess) {
      showDialog.value = false
    }
  }

  onMounted(() => {
    void fetchRoles()
  })

  return {
    roles,
    isLoading,
    isSaving,
    showDialog,
    form,
    fetchRoles,
    updateRole,
    openEdit,
    submitAndClose,
  }
}
