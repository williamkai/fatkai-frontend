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

/**
 * ExerciseCard 卡片漸層底色（依部位）。
 * 與 EXERCISE_PART_DOT_COLOR_MAP 為同一組部位各自獨立的視覺映射，數值不必相等。
 */
export const EXERCISE_PART_GRADIENT_MAP: Record<PartKey, string> = {
  胸: 'from-rose-400 to-red-500',
  背: 'from-sky-400 to-blue-600',
  腿: 'from-emerald-400 to-green-600',
  肩: 'from-amber-400 to-orange-500',
  手: 'from-purple-400 to-violet-600',
  核心: 'from-gray-400 to-zinc-600',
  有氧: 'from-cyan-400 to-teal-600',
  全身: 'from-teal-400 to-emerald-600',
}

/** ExerciseListItem 小圓點提示色（依部位） */
export const EXERCISE_PART_DOT_COLOR_MAP: Record<PartKey, string> = {
  胸: 'bg-red-400',
  背: 'bg-blue-400',
  腿: 'bg-green-400',
  肩: 'bg-amber-400',
  手: 'bg-purple-400',
  核心: 'bg-zinc-400',
  有氧: 'bg-cyan-400',
  全身: 'bg-emerald-400',
}

/** 與 EXERCISE_PART_GRADIENT_MAP / EXERCISE_PART_DOT_COLOR_MAP 原本的比對順序一致 */
const COLOR_MATCH_ORDER: PartKey[] = ['胸', '背', '腿', '肩', '手', '核心', '有氧', '全身']

/**
 * 依 part 內容決定 ExerciseCard 卡片漸層底色；空值回退中性灰、無法辨識回退預設漸層。
 */
export function resolveExercisePartGradient(part: string | null): string {
  if (!part) {
    return 'from-gray-400 to-gray-500'
  }
  for (const key of COLOR_MATCH_ORDER) {
    if (part.includes(key)) {
      return EXERCISE_PART_GRADIENT_MAP[key]
    }
  }
  return 'from-orange-400 to-pink-500'
}

/**
 * 依 part 內容決定 ExerciseListItem 小圓點顏色；空值或無法辨識時皆回退預設色。
 */
export function resolveExercisePartDotColor(part: string | null | undefined): string {
  const p = part || ''
  for (const key of COLOR_MATCH_ORDER) {
    if (p.includes(key)) {
      return EXERCISE_PART_DOT_COLOR_MAP[key]
    }
  }
  return 'bg-orange-400'
}

/** ExerciseListToolbar 部位篩選 chips 清單（不含「全身」，與既有 UI 一致） */
export const EXERCISE_PART_FILTER_KEYS: PartKey[] = ['胸', '背', '腿', '肩', '手', '核心', '有氧']
