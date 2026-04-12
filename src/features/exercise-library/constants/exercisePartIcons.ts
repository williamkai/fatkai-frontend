/**
 * 依後端回傳的 part 字串對應列表／卡片圖示（public 路徑或 emoji）。
 * 請將對應 PNG 置於 public/images/library/exercise/（檔名見下方註解）。
 */
export const EXERCISE_PART_ICON_MAP = {
  胸: '/images/library/exercise/chest-1.png',
  背: '/images/library/exercise/back-1.png',
  腿: '/images/library/exercise/legs-2.png',
  肩: '/images/library/exercise/shoulders-1.png',
  手: '/images/library/exercise/arms-1.png',
  核心: '/images/library/exercise/core-1.png',
  全身: '/images/library/exercise/fullbody.png',
  有氧: '/images/library/exercise/cardio.png',
} as const

type PartKey = keyof typeof EXERCISE_PART_ICON_MAP

/** 較長／較具體的關鍵字先比對，避免誤判 */
const MATCH_ORDER: PartKey[] = ['有氧', '核心', '全身', '胸', '背', '腿', '肩', '手']

/**
 * 以 part 內容（含子字串）決定圖示；無法辨識時回傳 emoji。
 */
export function resolveExercisePartIcon(part: string | null | undefined): string {
  const p = (part ?? '').trim()
  if (!p) {
    return EXERCISE_PART_ICON_MAP['全身']
  }
  for (const key of MATCH_ORDER) {
    if (p.includes(key)) {
      return EXERCISE_PART_ICON_MAP[key]
    }
  }
  return '💪'
}
