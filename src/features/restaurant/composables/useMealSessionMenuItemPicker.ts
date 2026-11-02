import type { Ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'

import { adminMenuItemAPI } from '../api'
import type { MenuItem, MenuItemQueryParams } from '../types'

export interface UseMealSessionMenuItemPickerReturn {
  menuItems: Ref<MenuItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  queryParams: MenuItemQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
}

export function useMealSessionMenuItemPicker(
  open: Ref<boolean>,
): UseMealSessionMenuItemPickerReturn {
  const base = useBaseList<MenuItem, MenuItemQueryParams>(
    {
      list: (params) =>
        adminMenuItemAPI.list({ ...params, keyword: params.keyword?.trim(), is_active: true }),
    },
    { page: 1, per_page: 20, keyword: '', is_active: true },
  )
  watch(open, (value) => {
    if (value) {
      base.queryParams.keyword = ''
      base.handleSearch()
    }
  })
  onMounted(() => {
    if (open.value) void base.fetchData()
  })
  return {
    menuItems: base.list,
    total: base.total,
    isLoading: base.isLoading,
    loadError: base.loadError,
    queryParams: base.queryParams,
    fetchData: base.fetchData,
    handleSearch: base.handleSearch,
    changePage: base.changePage,
  }
}
