import type { ComputedRef, Ref } from 'vue'

import type { MenuItem, MenuItemFormValue } from '../types'
import { menuItemToForm, toMenuItemCreate, toMenuItemUpdate } from '../utils/menuItemForm'
import { useAdminMenuItems, type UseAdminMenuItemsReturn } from './useAdminMenuItems'

export interface UseAdminMenuItemPageReturn extends UseAdminMenuItemsReturn {
  showDialog: Ref<boolean>
  editData: ComputedRef<MenuItemFormValue | null>
  openCreate: () => void
  openEdit: (item: MenuItem) => void
  handleSubmit: (form: MenuItemFormValue, imageFile: File | null) => Promise<void>
}

/** 頁面操作：管理表單模式與送出結果，view 只負責組裝畫面。 */
export function useAdminMenuItemPage(): UseAdminMenuItemPageReturn {
  const items = useAdminMenuItems()
  const showDialog = ref(false)
  const editingItem = ref<MenuItem | null>(null)
  const editData = computed<MenuItemFormValue | null>(() =>
    editingItem.value ? menuItemToForm(editingItem.value) : null,
  )

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: MenuItem): void => {
    editingItem.value = item
    showDialog.value = true
  }

  const handleSubmit = async (form: MenuItemFormValue, imageFile: File | null): Promise<void> => {
    if (items.isSubmitting.value || items.isUploading.value) return
    const original = editingItem.value
    if (original) {
      const patch = toMenuItemUpdate(original, form)
      if (Object.keys(patch).length === 0) {
        showDialog.value = false
        return
      }
      // not_found：菜色已在別處刪除（已提示並重讀），一併關閉編輯畫面。
      if ((await items.updateItem(original.id, patch)) !== 'failed') showDialog.value = false
      return
    }
    if (await items.createItem(toMenuItemCreate(form), imageFile)) showDialog.value = false
  }

  return { ...items, showDialog, editData, openCreate, openEdit, handleSubmit }
}
