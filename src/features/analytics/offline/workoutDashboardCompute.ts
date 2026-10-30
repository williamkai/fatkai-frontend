/**
 * 對照後端 `app/features/fitness/use_cases/get_workout_dashboard.py`，逐規則 port，供本機優先模式
 * 下由 `workout_session_mirror` 直接算出跟 API 一樣形狀的健身儀表板／篩選中繼資料，不用打後端。
 * 放在 workout-log 底下（不是 analytics）：跟後端把這個 use case 放在 fitness feature 自己的
 * use_cases/、而非跨功能 app/use_cases/，是同樣的理由——這個聚合只需要 workout-log 自己的資料。
 */
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { cleanFloat, roundHalfUp } from '@/core/utils/numeric'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type {
  AnalyticsDailyExerciseRecord,
  AnalyticsExerciseOption,
  AnalyticsExerciseProgressSummary,
  AnalyticsPartProgressSummary,
  AnalyticsWorkoutAggregationParams,
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataResponse,
  AnalyticsWorkoutSetDetail,
} from '../types'
import { formatWorkoutSetLine } from '@/features/workout-log/composables/workoutSetDisplay'
import type { WorkoutSessionMirrorRecord } from '@/features/workout-log/offline/types'

const UNCLASSIFIED_PART = '其他'

interface FlatSetRow {
  recordDate: string
  exerciseId: number
  exerciseName: string
  exercisePart: string | null
  sessionId: number
  sessionStartTime: string
  setId: number
  setOrder: number
  weight: number
  reps: number
  rpe: number | null
}

function resolveExerciseId(set: WorkoutSessionMirrorRecord['sets'][number]): number {
  if (set.exerciseServerId != null) return set.exerciseServerId
  if (set.exerciseClientUuid) return localIdFromClientUuid(set.exerciseClientUuid)
  return 0
}

/** 動作目錄索引：Session 的 set 以 serverId（案例 A）或 clientUuid（案例 B）指向動作 */
interface ExerciseCatalogIndex {
  byServerId: Map<number, ExerciseCatalogMirrorRecord>
  byClientUuid: Map<string, ExerciseCatalogMirrorRecord>
}

function buildCatalogIndex(catalog: ExerciseCatalogMirrorRecord[]): ExerciseCatalogIndex {
  const byServerId = new Map<number, ExerciseCatalogMirrorRecord>()
  const byClientUuid = new Map<string, ExerciseCatalogMirrorRecord>()
  for (const record of catalog) {
    if (record.serverId != null) byServerId.set(record.serverId, record)
    byClientUuid.set(record.clientUuid, record)
  }
  return { byServerId, byClientUuid }
}

/** 比照後端儀表板 JOIN 現行 Exercise：目錄有就用目錄的名稱／部位，沒有才退回 Session 快照 */
function resolveExerciseDisplay(
  set: WorkoutSessionMirrorRecord['sets'][number],
  index: ExerciseCatalogIndex,
): { name: string | null; part: string | null } {
  const live =
    (set.exerciseServerId != null ? index.byServerId.get(set.exerciseServerId) : undefined) ??
    (set.exerciseClientUuid ? index.byClientUuid.get(set.exerciseClientUuid) : undefined)
  if (live) return { name: live.name, part: live.part }
  return { name: set.exerciseName, part: set.exercisePart }
}

function inDateRange(recordDate: string, startDate: string, endDate: string): boolean {
  return recordDate >= startDate && recordDate <= endDate
}

/** 巨集篩選：session_titles/exercise_parts/exercise_ids 皆為「有給就篩、沒給就全收」 */
function matchesMacroFilters(
  record: WorkoutSessionMirrorRecord,
  sessionTitles?: string[],
): boolean {
  if (sessionTitles && sessionTitles.length > 0) {
    return record.title != null && sessionTitles.includes(record.title)
  }
  return true
}

function flattenSets(
  records: WorkoutSessionMirrorRecord[],
  startDate: string,
  endDate: string,
  catalog: ExerciseCatalogMirrorRecord[],
  sessionTitles?: string[],
): FlatSetRow[] {
  const catalogIndex = buildCatalogIndex(catalog)
  const rows: FlatSetRow[] = []
  for (const record of records) {
    // 待同步刪除的場次使用者已經刪掉，不列入
    if (record.syncStatus === 'pending_delete') continue
    const recordDate = toTpeCalendarDateYmd(record.startTime)
    if (!inDateRange(recordDate, startDate, endDate)) continue
    if (!matchesMacroFilters(record, sessionTitles)) continue

    const sessionId = record.serverId ?? localIdFromClientUuid(record.clientUuid)
    record.sets.forEach((set, index) => {
      const display = resolveExerciseDisplay(set, catalogIndex)
      rows.push({
        recordDate,
        exerciseId: resolveExerciseId(set),
        exerciseName: display.name ?? '未知動作',
        exercisePart: display.part,
        sessionId,
        sessionStartTime: record.startTime,
        setId: sessionId * 1000 + index,
        setOrder: index,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe,
      })
    })
  }
  return rows
}

/** 微篩選：對有設定門檻的動作只留 weight >= threshold 的列；沒設定門檻的動作全收 */
function applyMinWeightThresholds(
  rows: FlatSetRow[],
  thresholds?: Record<number, number>,
): FlatSetRow[] {
  if (!thresholds || Object.keys(thresholds).length === 0) return rows
  return rows.filter((row) => {
    const threshold = thresholds[row.exerciseId]
    if (threshold == null) return true
    return row.weight >= threshold
  })
}

function applyExerciseFilters(
  rows: FlatSetRow[],
  exerciseParts?: string[],
  exerciseIds?: number[],
): FlatSetRow[] {
  let filtered = rows
  if (exerciseParts && exerciseParts.length > 0) {
    filtered = filtered.filter(
      (row) => row.exercisePart != null && exerciseParts.includes(row.exercisePart),
    )
  }
  if (exerciseIds && exerciseIds.length > 0) {
    filtered = filtered.filter((row) => exerciseIds.includes(row.exerciseId))
  }
  return filtered
}

function buildDailyRecord(recordDate: string, rows: FlatSetRow[]): AnalyticsDailyExerciseRecord {
  const sorted = [...rows].sort((a, b) => {
    const timeDiff = a.sessionStartTime.localeCompare(b.sessionStartTime)
    if (timeDiff !== 0) return timeDiff
    if (a.sessionId !== b.sessionId) return a.sessionId - b.sessionId
    return a.setOrder - b.setOrder
  })

  const maxWeight = Math.max(...sorted.map((row) => row.weight))
  const totalVolume = roundHalfUp(
    sorted.reduce((sum, row) => sum + row.weight * row.reps, 0),
    2,
  )
  const avgWeight = roundHalfUp(
    cleanFloat(sorted.reduce((sum, row) => sum + row.weight, 0) / sorted.length),
    2,
  )

  const sets: AnalyticsWorkoutSetDetail[] = sorted.map((row) => ({
    set_id: row.setId,
    session_id: row.sessionId,
    session_start_time: row.sessionStartTime,
    set_order: row.setOrder,
    weight: row.weight,
    reps: row.reps,
    rpe: row.rpe,
    display_text: formatWorkoutSetLine(row),
  }))

  return {
    record_date: recordDate,
    max_weight: maxWeight,
    total_volume: totalVolume,
    avg_weight: avgWeight,
    total_sets: sorted.length,
    sets,
  }
}

function groupToPartsProgress(rows: FlatSetRow[]): AnalyticsPartProgressSummary[] {
  // part → exerciseId → recordDate → rows；用 Map 保留第一次出現的順序，比照後端 dict 分組順序
  const partMap = new Map<string, Map<number, Map<string, FlatSetRow[]>>>()
  const exerciseNames = new Map<string, Map<number, string>>()

  for (const row of rows) {
    const partKey = row.exercisePart ?? UNCLASSIFIED_PART
    let exerciseMap = partMap.get(partKey)
    if (!exerciseMap) {
      exerciseMap = new Map()
      partMap.set(partKey, exerciseMap)
    }
    let dateMap = exerciseMap.get(row.exerciseId)
    if (!dateMap) {
      dateMap = new Map()
      exerciseMap.set(row.exerciseId, dateMap)
    }
    let dayRows = dateMap.get(row.recordDate)
    if (!dayRows) {
      dayRows = []
      dateMap.set(row.recordDate, dayRows)
    }
    dayRows.push(row)

    let nameMap = exerciseNames.get(partKey)
    if (!nameMap) {
      nameMap = new Map()
      exerciseNames.set(partKey, nameMap)
    }
    if (!nameMap.has(row.exerciseId)) nameMap.set(row.exerciseId, row.exerciseName)
  }

  const parts: AnalyticsPartProgressSummary[] = []
  for (const [partKey, exerciseMap] of partMap) {
    const exercises: AnalyticsExerciseProgressSummary[] = []
    for (const [exerciseId, dateMap] of exerciseMap) {
      const dailyRecords = Array.from(dateMap.entries()).map(([recordDate, dayRows]) =>
        buildDailyRecord(recordDate, dayRows),
      )
      dailyRecords.sort((a, b) => a.record_date.localeCompare(b.record_date))
      exercises.push({
        exercise_id: exerciseId,
        exercise_name: exerciseNames.get(partKey)?.get(exerciseId) ?? '未知動作',
        daily_records: dailyRecords,
      })
    }
    parts.push({ part_name: partKey, exercises })
  }
  return parts
}

export function computeWorkoutDashboard(
  records: WorkoutSessionMirrorRecord[],
  params: AnalyticsWorkoutAggregationParams,
  catalog: ExerciseCatalogMirrorRecord[] = [],
): AnalyticsWorkoutDashboardResponse {
  const flat = flattenSets(
    records,
    params.start_date,
    params.end_date,
    catalog,
    params.session_titles,
  )
  const filtered = applyMinWeightThresholds(
    applyExerciseFilters(flat, params.exercise_parts, params.exercise_ids),
    params.min_weight_thresholds,
  )

  return {
    start_date: params.start_date,
    end_date: params.end_date,
    parts_progress: groupToPartsProgress(filtered),
  }
}

function resolveExerciseType(
  exerciseId: number,
  catalog: ExerciseCatalogMirrorRecord[],
): string | null {
  const match =
    exerciseId > 0
      ? catalog.find((r) => r.serverId === exerciseId)
      : catalog.find((r) => localIdFromClientUuid(r.clientUuid) === exerciseId)
  return match?.exerciseType ?? null
}

export function buildWorkoutFilterMetadata(
  records: WorkoutSessionMirrorRecord[],
  catalog: ExerciseCatalogMirrorRecord[],
  startDate: string,
  endDate: string,
): AnalyticsWorkoutFilterMetadataResponse {
  const inRangeRecords = records.filter(
    (record) =>
      record.syncStatus !== 'pending_delete' &&
      inDateRange(toTpeCalendarDateYmd(record.startTime), startDate, endDate),
  )

  const sessionTitles: string[] = []
  const seenTitles = new Set<string>()
  for (const record of inRangeRecords) {
    if (record.title != null && !seenTitles.has(record.title)) {
      seenTitles.add(record.title)
      sessionTitles.push(record.title)
    }
  }

  const rows = flattenSets(inRangeRecords, startDate, endDate, catalog)
  const exerciseParts: string[] = []
  const seenParts = new Set<string>()
  const exercises: AnalyticsExerciseOption[] = []
  const seenExerciseIds = new Set<number>()

  for (const row of rows) {
    if (row.exercisePart != null && !seenParts.has(row.exercisePart)) {
      seenParts.add(row.exercisePart)
      exerciseParts.push(row.exercisePart)
    }
    if (!seenExerciseIds.has(row.exerciseId)) {
      seenExerciseIds.add(row.exerciseId)
      exercises.push({
        id: row.exerciseId,
        name: row.exerciseName,
        part: row.exercisePart,
        exercise_type: resolveExerciseType(row.exerciseId, catalog),
      })
    }
  }

  return { session_titles: sessionTitles, exercise_parts: exerciseParts, exercises }
}
