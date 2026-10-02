import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { isStaleChunkLoadError } from '@/core/utils/staleChunkLoad'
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
  /** 正在查詢導覽文章的類型；沒有進行中的查詢為 null（供卡片顯示載入狀態） */
  pendingType: Ref<NoteGuideType | null>
  navigateToGuide: (type: NoteGuideType, fallback: RouteLocationRaw | null) => Promise<void>
}

/**
 * 點擊時才查導覽文章再轉跳：優先文章，其次備援路徑；
 * 讀取失敗時依有無備援給出對應提示，文章與備援都沒有（查詢成功）則提示尚未撰寫。
 */
export function useGuideNavigation(): UseGuideNavigationReturn {
  const router = useRouter()
  const { loadGuideNotes } = usePublicGuideNotes()
  const pendingType = ref<NoteGuideType | null>(null)

  const navigateToGuide = async (
    type: NoteGuideType,
    fallback: RouteLocationRaw | null,
  ): Promise<void> => {
    if (pendingType.value !== null) return
    pendingType.value = type
    try {
      const notes = await loadGuideNotes(type, {
        errorMessage: fallback ? '讀取最新導覽失敗，已改用內建指南' : '讀取導覽失敗，請稍後再試',
      })
      // 讀取失敗已在 loadGuideNotes 提示；沒有備援就留在原頁，不再重複提示「撰寫中」
      if (notes === null && !fallback) return
      const target = resolveGuideTarget(notes ?? [], fallback)
      if (!target) {
        ElMessage.info('這個模組的導覽介紹還在撰寫中')
        return
      }
      await router.push(target)
    } catch (error: unknown) {
      // 全域 router.onError 已啟動整頁復原，不再疊加提示。
      if (isStaleChunkLoadError(error)) return
      if (error instanceof AppError) {
        showComposableApiErrorToast(error, '無法開啟導覽，請稍後再試')
      } else {
        console.error('導覽跳轉失敗', error)
        ElMessage.error('無法開啟導覽，請稍後再試')
      }
    } finally {
      pendingType.value = null
    }
  }

  return { pendingType, navigateToGuide }
}
