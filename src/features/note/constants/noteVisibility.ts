import type { NoteVisibility, NoteVisibilityState } from '../types'

export interface NoteVisibilityOption {
  value: NoteVisibility
  label: string
}

/** 建立／編輯表單可選項；使用者只能在私人／公開間選擇，pending/rejected 由伺服器決定。 */
export const NOTE_VISIBILITY_OPTIONS: NoteVisibilityOption[] = [
  { value: 'private', label: '私人' },
  { value: 'public', label: '公開' },
]

export interface NoteVisibilityStateMeta {
  label: string
  /** el-tag type：對齊筆記卡片、詳情頁徽章、Admin 列表的顏色語意 */
  tagType: 'success' | 'warning' | 'danger' | 'info'
  /** Tailwind 徽章樣式（NoteCard／NoteDetailView 等非 el-tag 場景使用） */
  badgeClass: string
}

/**
 * 4 種可見性狀態的顯示文字與顏色，供筆記卡片、詳情頁、列表篩選、Admin 審核頁共用同一份對照，
 * 避免各元件各自判斷、顯示不一致（例如過去 pending 沒有對應選項時會被誤標成「私人」）。
 */
export const NOTE_VISIBILITY_STATE_META: Record<NoteVisibilityState, NoteVisibilityStateMeta> = {
  private: {
    label: '私人',
    tagType: 'info',
    badgeClass: 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-gray-400',
  },
  public: {
    label: '公開',
    tagType: 'success',
    badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  pending: {
    label: '審核中',
    tagType: 'warning',
    badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  },
  rejected: {
    label: '已駁回',
    tagType: 'danger',
    badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  },
}

export interface NoteVisibilityFilterOption {
  /** undefined 代表不帶 visibility 參數，查詢本人全部筆記 */
  value: NoteVisibilityState | undefined
  label: string
}

/** 私人筆記列表頁的狀態篩選選項；「全部」對應不帶 visibility 查詢參數。 */
export const NOTE_VISIBILITY_FILTER_OPTIONS: NoteVisibilityFilterOption[] = [
  { value: undefined, label: '全部' },
  { value: 'private', label: NOTE_VISIBILITY_STATE_META.private.label },
  { value: 'public', label: NOTE_VISIBILITY_STATE_META.public.label },
  { value: 'pending', label: NOTE_VISIBILITY_STATE_META.pending.label },
  { value: 'rejected', label: NOTE_VISIBILITY_STATE_META.rejected.label },
]
