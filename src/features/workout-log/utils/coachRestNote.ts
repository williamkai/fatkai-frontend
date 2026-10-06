import type { DraftSet } from '@/features/coaching/types'

/** 建議組休只轉成備註，不當作學員已完成的實際組休。 */
export function buildCoachRestNoteLines(sets: DraftSet[]): string[] {
  const groups = new Map<number, DraftSet[]>()
  for (const set of sets) {
    const group = groups.get(set.exercise_id) ?? []
    group.push(set)
    groups.set(set.exercise_id, group)
  }

  const lines: string[] = []
  for (const group of groups.values()) {
    const secondsBySet = new Map<number, number[]>()
    group.forEach((set, index) => {
      if (set.rest_seconds === null) return
      const indices = secondsBySet.get(set.rest_seconds) ?? []
      indices.push(index + 1)
      secondsBySet.set(set.rest_seconds, indices)
    })
    if (secondsBySet.size === 0) continue

    const restTargets = [...secondsBySet.entries()]
      .map(([seconds, indices]) =>
        indices.length === group.length
          ? `${seconds} 秒`
          : `第 ${indices.join('、')} 組 ${seconds} 秒`,
      )
      .join('；')
    lines.push(`【教練建議組休】${group[0]?.exercise_name || '未命名動作'}：${restTargets}`)
  }
  return lines
}
