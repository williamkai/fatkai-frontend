import type { ComputedRef, Ref } from 'vue'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { coachingRelationshipAPI } from '../api'
import type { RelationshipDetail } from '../types'

export interface UseCoachingStudentReturn {
  relationshipId: ComputedRef<number | null>
  relationship: Ref<RelationshipDetail | null>
  isLoading: Ref<boolean>
  loadFailed: Ref<boolean>
  canManage: ComputedRef<boolean>
  studentName: ComputedRef<string>
  fetchStudent: () => Promise<void>
}

/** Resolve the student from the relationship, clearing stale identity on route changes. */
export function useCoachingStudent(routeId: Readonly<Ref<unknown>>): UseCoachingStudentReturn {
  const relationshipId = computed<number | null>(() => {
    const raw = routeId.value
    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null
    const id = Number(raw)
    return Number.isSafeInteger(id) ? id : null
  })
  const relationship = ref<RelationshipDetail | null>(null)
  const isLoading = ref(false)
  const loadFailed = ref(false)
  let generation = 0

  const canManage = computed<boolean>(
    () =>
      relationship.value !== null &&
      relationship.value.id === relationshipId.value &&
      relationship.value.my_role === 'coach' &&
      relationship.value.is_active,
  )
  const studentName = computed<string>(
    () => relationship.value?.counterpart.nickname?.trim() || '未設定暱稱的學員',
  )

  const fetchStudent = async (): Promise<void> => {
    const requestGeneration = ++generation
    const id = relationshipId.value
    relationship.value = null
    loadFailed.value = false
    isLoading.value = id !== null
    if (id === null) {
      loadFailed.value = true
      return
    }
    try {
      const response = await coachingRelationshipAPI.get(id)
      if (requestGeneration !== generation) return
      if (!response.result || response.data.id !== id) {
        loadFailed.value = true
        ElMessage.error(response.message || '載入學員資料失敗')
        return
      }
      relationship.value = response.data
    } catch (error: unknown) {
      if (requestGeneration !== generation) return
      loadFailed.value = true
      showComposableApiErrorToast(error, '載入學員資料失敗')
    } finally {
      if (requestGeneration === generation) isLoading.value = false
    }
  }

  watch(relationshipId, () => void fetchStudent(), { immediate: true, flush: 'sync' })
  onUnmounted(() => {
    generation += 1
  })

  return {
    relationshipId,
    relationship,
    isLoading,
    loadFailed,
    canManage,
    studentName,
    fetchStudent,
  }
}
