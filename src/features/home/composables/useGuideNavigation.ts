import type { RouteLocationRaw } from 'vue-router'
import type { NoteGuideType, NotePublicRead } from '@/features/note/types'

/** 有導覽文章就跳第一篇（後端依建立時間由舊到新排序），否則退回前端寫死的備援路徑 */
export function resolveGuideTarget(
  notes: readonly NotePublicRead[],
  fallback: RouteLocationRaw | null,
): RouteLocationRaw | null {
  const firstNote = notes[0]
  if (firstNote) return { name: 'PublicNoteDetail', params: { id: firstNote.id } }
  return fallback
}

export interface UseGuideNavigationReturn {
  isNavigating: Ref<boolean>
  navigateToGuide: (type: NoteGuideType, fallback: RouteLocationRaw | null) => Promise<void>
}

/** 點擊時才查導覽文章再轉跳；文章不存在或讀取失敗就走備援路徑，連備援都沒有則提示尚未撰寫 */
export function useGuideNavigation(): UseGuideNavigationReturn {
  const router = useRouter()
  const { loadGuideNotes } = usePublicGuideNotes()
  const isNavigating = ref(false)

  const navigateToGuide = async (
    type: NoteGuideType,
    fallback: RouteLocationRaw | null,
  ): Promise<void> => {
    if (isNavigating.value) return
    isNavigating.value = true
    try {
      const notes = await loadGuideNotes(type)
      const target = resolveGuideTarget(notes, fallback)
      if (!target) {
        ElMessage.info('這個模組的導覽介紹還在撰寫中')
        return
      }
      await router.push(target)
    } finally {
      isNavigating.value = false
    }
  }

  return { isNavigating, navigateToGuide }
}
