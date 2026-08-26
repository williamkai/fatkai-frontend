import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { lifeCalculatorPersonAPI } from '../api'
import type {
  CreateLifeCalculatorPersonData,
  LifeCalculatorPerson,
  UpdateLifeCalculatorPersonData,
} from '../types'

export interface UseLifeCalculatorPeopleReturn {
  people: Ref<LifeCalculatorPerson[]>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  fetchPeople: () => Promise<void>
  createPerson: (data: CreateLifeCalculatorPersonData) => Promise<LifeCalculatorPerson | null>
  updatePerson: (
    id: number,
    data: UpdateLifeCalculatorPersonData,
  ) => Promise<LifeCalculatorPerson | null>
  deletePerson: (person: LifeCalculatorPerson) => Promise<boolean>
}

export function useLifeCalculatorPeople(): UseLifeCalculatorPeopleReturn {
  const people = ref<LifeCalculatorPerson[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)

  const fetchPeople = async (): Promise<void> => {
    isLoading.value = true
    try {
      const res = await lifeCalculatorPersonAPI.list()
      if (res.result) people.value = res.data
    } catch (error) {
      showComposableApiErrorToast(error, '載入追蹤對象失敗')
    } finally {
      isLoading.value = false
    }
  }

  const createPerson = async (
    data: CreateLifeCalculatorPersonData,
  ): Promise<LifeCalculatorPerson | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await lifeCalculatorPersonAPI.create(data)
      if (!res.result) {
        ElMessage.error(res.message || '新增失敗')
        return null
      }
      ElMessage.success('新增成功')
      await fetchPeople()
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '新增失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  const updatePerson = async (
    id: number,
    data: UpdateLifeCalculatorPersonData,
  ): Promise<LifeCalculatorPerson | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await lifeCalculatorPersonAPI.update(id, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新失敗')
        return null
      }
      ElMessage.success('變更已儲存')
      await fetchPeople()
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  const deletePerson = async (person: LifeCalculatorPerson): Promise<boolean> => {
    return confirmAndDelete(
      async () => {
        const res = await lifeCalculatorPersonAPI.delete(person.id)
        return res.result
      },
      {
        message: `確定要刪除「${person.relation_label}」嗎？綁定此對象的目標會保留但解除綁定。`,
        successMessage: '已刪除',
        afterSuccess: () => fetchPeople(),
      },
    )
  }

  onMounted(() => {
    void fetchPeople()
  })

  return { people, isLoading, isSaving, fetchPeople, createPerson, updatePerson, deletePerson }
}
