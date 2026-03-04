// features/_template/composables/useTemplate.ts
import { ref } from 'vue'
import * as api from '../api'
import type { TemplateItem } from '../types'

export function useTemplate() {
  const list = ref<TemplateItem[]>([])
  const loading = ref(false)
  const error = ref<unknown>(null)

  const fetchList = async () => {
    loading.value = true
    try {
      const res = await api.getTemplateList()
      list.value = res.data.data
    } catch (err) {
      error.value = err
      console.error('Fetch Template Error:', err)
    } finally {
      loading.value = false
    }
  }

  return {
    list,
    loading,
    error,
    fetchList,
  }
}
