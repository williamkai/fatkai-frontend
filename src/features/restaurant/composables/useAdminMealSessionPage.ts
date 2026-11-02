import type { ComputedRef, Ref } from 'vue'

import type { MealSessionFormValue, MealSessionRead } from '../types'
import { getMealSessionActions, type MealSessionActions } from '../utils/mealSessionActions'
import { toMealSessionCreate, toMealSessionUpdate } from '../utils/mealSessionForm'
import { useAdminMealSessions, type UseAdminMealSessionsReturn } from './useAdminMealSessions'

export interface MealSessionRow extends MealSessionRead {
  actions: MealSessionActions
}

export interface UseAdminMealSessionPageReturn extends UseAdminMealSessionsReturn {
  rows: ComputedRef<MealSessionRow[]>
  showDialog: Ref<boolean>
  editingSession: Ref<MealSessionRead | null>
  isOpening: Ref<boolean>
  openCreate: () => void
  openEdit: (session: MealSessionRead) => Promise<void>
  handleSubmit: (form: MealSessionFormValue) => Promise<void>
}

export function useAdminMealSessionPage(): UseAdminMealSessionPageReturn {
  const items = useAdminMealSessions()
  const showDialog = ref(false)
  const editingSession = ref<MealSessionRead | null>(null)
  const isOpening = ref(false)
  // 不加定時器；狀態與動作以本次讀取列表時為準。
  const rows = computed<MealSessionRow[]>(() => {
    const nowMs = Date.now()
    return items.sessions.value.map((session) => ({
      ...session,
      actions: getMealSessionActions(session, nowMs),
    }))
  })

  const openCreate = (): void => {
    if (isOpening.value || items.isSubmitting.value) return
    editingSession.value = null
    showDialog.value = true
  }

  const openEdit = async (session: MealSessionRead): Promise<void> => {
    if (isOpening.value || items.isSubmitting.value) return
    isOpening.value = true
    try {
      const fresh = await items.getSession(session.id)
      if (!fresh || fresh.status === 'cancelled') {
        showDialog.value = false
        if (fresh) void items.fetchData()
        return
      }
      editingSession.value = fresh
      showDialog.value = true
    } finally {
      isOpening.value = false
    }
  }

  const handleSubmit = async (form: MealSessionFormValue): Promise<void> => {
    if (items.isSubmitting.value) return
    const original = editingSession.value
    if (original) {
      const patch = toMealSessionUpdate(original, form)
      if (Object.keys(patch).length === 0) {
        showDialog.value = false
        return
      }
      if ((await items.updateSession(original.id, patch)) !== 'failed') showDialog.value = false
      return
    }
    if ((await items.createSession(toMealSessionCreate(form))) === 'ok') showDialog.value = false
  }

  return {
    ...items,
    rows,
    showDialog,
    editingSession,
    isOpening,
    openCreate,
    openEdit,
    handleSubmit,
  }
}
