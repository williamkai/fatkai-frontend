/** 健身摘要選取列／趨勢圖用的複合 key（部位名 + 動作 id） */

export function buildWorkoutSummarySelectionKey(partName: string, exerciseId: number): string {
  return `${partName}::${exerciseId}`
}

export function parseWorkoutSummarySelectionKey(
  key: string,
): { partName: string; exerciseId: number } | null {
  const separatorIndex = key.lastIndexOf('::')
  if (separatorIndex <= 0) return null
  const partName = key.slice(0, separatorIndex)
  const exerciseId = Number(key.slice(separatorIndex + 2))
  if (!partName || !Number.isFinite(exerciseId)) return null
  return { partName, exerciseId }
}
