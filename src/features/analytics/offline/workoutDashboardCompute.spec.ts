import { describe, expect, it } from 'vitest'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type { AnalyticsWorkoutAggregationParams } from '../types'
import { buildWorkoutFilterMetadata, computeWorkoutDashboard } from './workoutDashboardCompute'
import type { WorkoutSessionMirrorRecord } from '@/features/workout-log/offline/types'

function set(
  overrides: Partial<WorkoutSessionMirrorRecord['sets'][number]> = {},
): WorkoutSessionMirrorRecord['sets'][number] {
  return {
    exerciseServerId: 3,
    exerciseClientUuid: null,
    exerciseName: '深蹲',
    exercisePart: '腿',
    weight: 60,
    reps: 8,
    rpe: 8,
    restSeconds: 90,
    ...overrides,
  }
}

function session(overrides: Partial<WorkoutSessionMirrorRecord> = {}): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'session-1',
    serverId: 1,
    title: '腿部訓練',
    note: null,
    startTime: '2026-07-25T04:00:00Z',
    endTime: '2026-07-25T05:00:00Z',
    sets: [set()],
    syncStatus: 'synced',
    ...overrides,
  }
}

function params(
  overrides: Partial<AnalyticsWorkoutAggregationParams> = {},
): AnalyticsWorkoutAggregationParams {
  return {
    start_date: '2026-07-01',
    end_date: '2026-07-31',
    ...overrides,
  }
}

describe('computeWorkoutDashboard', () => {
  it('單一動作單日聚合：max_weight／total_volume(Σw×r)／avg_weight(均值)／total_sets', () => {
    const dashboard = computeWorkoutDashboard(
      [session({ sets: [set({ weight: 60, reps: 8 }), set({ weight: 65, reps: 6 })] })],
      params(),
    )

    const record = dashboard.parts_progress[0]?.exercises[0]?.daily_records[0]
    expect(record?.max_weight).toBe(65)
    expect(record?.total_volume).toBe(870) // 60*8 + 65*6
    expect(record?.avg_weight).toBe(62.5)
    expect(record?.total_sets).toBe(2)
  })

  it('交錯部位、動作與日期時維持首次出現順序、首筆名稱，並累加同日組數', () => {
    const dashboard = computeWorkoutDashboard(
      [
        session({
          sets: [
            set({ exerciseServerId: 3, exerciseName: '深蹲' }),
            set({ exerciseServerId: 4, exerciseName: '划船', exercisePart: '背' }),
            set({ exerciseServerId: 5, exerciseName: '硬舉' }),
            set({ exerciseServerId: 3, exerciseName: '後來的名稱' }),
          ],
        }),
        session({
          clientUuid: 'session-earlier',
          serverId: 2,
          startTime: '2026-07-20T04:00:00Z',
          sets: [set({ exerciseServerId: 3, exerciseName: '更早日期的名稱' })],
        }),
      ],
      params(),
    )

    expect(dashboard.parts_progress.map((part) => part.part_name)).toEqual(['腿', '背'])
    const legs = dashboard.parts_progress[0]
    expect(
      legs?.exercises.map((exercise) => [exercise.exercise_id, exercise.exercise_name]),
    ).toEqual([
      [3, '深蹲'],
      [5, '硬舉'],
    ])
    expect(
      legs?.exercises[0]?.daily_records.map((record) => [record.record_date, record.total_sets]),
    ).toEqual([
      ['2026-07-20', 1],
      ['2026-07-25', 2],
    ])
    expect(dashboard.parts_progress[1]?.exercises[0]?.exercise_name).toBe('划船')
  })

  it('TPE 曆日分組：UTC 16:00 算台北隔天，不是 UTC 當天', () => {
    const dashboard = computeWorkoutDashboard(
      [session({ startTime: '2026-07-25T16:00:00Z' })],
      params(),
    )

    expect(dashboard.parts_progress[0]?.exercises[0]?.daily_records[0]?.record_date).toBe(
      '2026-07-26',
    )
  })

  it('exercise_part 為 null 時歸類到「其他」', () => {
    const dashboard = computeWorkoutDashboard(
      [session({ sets: [set({ exercisePart: null })] })],
      params(),
    )

    expect(dashboard.parts_progress[0]?.part_name).toBe('其他')
  })

  it('動作 id：exerciseServerId 優先，沒有時用 exerciseClientUuid 雜湊出的合成負數 id', () => {
    const withServerId = computeWorkoutDashboard(
      [session({ sets: [set({ exerciseServerId: 3, exerciseClientUuid: null })] })],
      params(),
    )
    expect(withServerId.parts_progress[0]?.exercises[0]?.exercise_id).toBe(3)

    const customId = localIdFromClientUuid('ex-custom')
    const withClientUuid = computeWorkoutDashboard(
      [session({ sets: [set({ exerciseServerId: null, exerciseClientUuid: 'ex-custom' })] })],
      params(),
    )
    expect(withClientUuid.parts_progress[0]?.exercises[0]?.exercise_id).toBe(customId)
  })

  it('日期範圍過濾：只收在 start_date/end_date（含端點）內的紀錄', () => {
    const dashboard = computeWorkoutDashboard(
      [
        session({ clientUuid: 's-in', startTime: '2026-07-15T04:00:00Z' }),
        session({ clientUuid: 's-before', startTime: '2026-06-30T04:00:00Z' }),
        session({ clientUuid: 's-after', startTime: '2026-08-01T04:00:00Z' }),
      ],
      params({ start_date: '2026-07-01', end_date: '2026-07-31' }),
    )

    const dates = dashboard.parts_progress[0]?.exercises[0]?.daily_records.map((r) => r.record_date)
    expect(dates).toEqual(['2026-07-15'])
  })

  it('session_titles 巨集篩選：有給就篩，沒給就全收', () => {
    const records = [
      session({ clientUuid: 's-a', title: '腿部訓練' }),
      session({ clientUuid: 's-b', title: '背部訓練' }),
    ]

    const filtered = computeWorkoutDashboard(records, params({ session_titles: ['腿部訓練'] }))
    const unfiltered = computeWorkoutDashboard(records, params())

    expect(filtered.parts_progress[0]?.exercises[0]?.daily_records[0]?.total_sets).toBe(1)
    expect(unfiltered.parts_progress[0]?.exercises[0]?.daily_records[0]?.total_sets).toBe(2)
  })

  it('exercise_parts／exercise_ids 篩選：有給就篩，沒給就全收', () => {
    const records = [
      session({
        clientUuid: 's-a',
        sets: [
          set({ exerciseServerId: 3, exercisePart: '腿' }),
          set({ exerciseServerId: 4, exercisePart: '背' }),
        ],
      }),
    ]

    const byPart = computeWorkoutDashboard(records, params({ exercise_parts: ['腿'] }))
    expect(byPart.parts_progress).toHaveLength(1)
    expect(byPart.parts_progress[0]?.part_name).toBe('腿')

    const byId = computeWorkoutDashboard(records, params({ exercise_ids: [4] }))
    expect(byId.parts_progress[0]?.exercises[0]?.exercise_id).toBe(4)
  })

  it('min_weight_thresholds 微篩選：有設定門檻的動作只留 weight>=threshold，沒設定的動作全收', () => {
    const records = [
      session({
        sets: [
          set({ exerciseServerId: 3, weight: 40 }), // 低於門檻，應被濾掉
          set({ exerciseServerId: 3, weight: 70 }), // 高於門檻，保留
          set({ exerciseServerId: 4, weight: 20, exercisePart: '背' }), // 未設定門檻，全收
        ],
      }),
    ]

    const dashboard = computeWorkoutDashboard(records, params({ min_weight_thresholds: { 3: 60 } }))

    const exercise3 = dashboard.parts_progress
      .flatMap((p) => p.exercises)
      .find((e) => e.exercise_id === 3)
    const exercise4 = dashboard.parts_progress
      .flatMap((p) => p.exercises)
      .find((e) => e.exercise_id === 4)
    expect(exercise3?.daily_records[0]?.total_sets).toBe(1)
    expect(exercise3?.daily_records[0]?.max_weight).toBe(70)
    expect(exercise4?.daily_records[0]?.total_sets).toBe(1)
  })

  it('daily_records 依 record_date 升冪排序，sets 依 (session_start_time, session_id, set_order) 排序', () => {
    const records = [
      session({
        clientUuid: 's-late',
        serverId: 2,
        startTime: '2026-07-20T04:00:00Z',
        sets: [set({ weight: 10, reps: 1 })],
      }),
      session({
        clientUuid: 's-early',
        serverId: 1,
        startTime: '2026-07-10T04:00:00Z',
        sets: [set({ weight: 20, reps: 1 })],
      }),
    ]

    const dashboard = computeWorkoutDashboard(records, params())

    const dates = dashboard.parts_progress[0]?.exercises[0]?.daily_records.map((r) => r.record_date)
    expect(dates).toEqual(['2026-07-10', '2026-07-20'])
  })

  it('display_text 用既有 formatWorkoutSetLine 格式（weight kg × reps @RPE n）', () => {
    const dashboard = computeWorkoutDashboard(
      [session({ sets: [set({ weight: 60, reps: 8, rpe: 8 })] })],
      params(),
    )

    expect(dashboard.parts_progress[0]?.exercises[0]?.daily_records[0]?.sets[0]?.display_text).toBe(
      '60kg × 8 @RPE 8',
    )
  })
})

describe('待同步刪除的場次', () => {
  it('computeWorkoutDashboard 與 buildWorkoutFilterMetadata 都不列入', () => {
    const records = [
      session({ clientUuid: 'kept', serverId: 1 }),
      session({
        clientUuid: 'deleted',
        serverId: 2,
        title: '已刪除',
        syncStatus: 'pending_delete',
      }),
    ]

    const dashboard = computeWorkoutDashboard(records, params())
    const totalSets = dashboard.parts_progress
      .flatMap((part) => part.exercises)
      .flatMap((exercise) => exercise.daily_records)
      .reduce((sum, day) => sum + day.total_sets, 0)
    expect(totalSets).toBe(1)

    const metadata = buildWorkoutFilterMetadata(records, [], '2026-07-01', '2026-07-31')
    expect(metadata.session_titles).toEqual(['腿部訓練'])
  })
})

describe('buildWorkoutFilterMetadata', () => {
  function catalogRecord(
    overrides: Partial<ExerciseCatalogMirrorRecord> = {},
  ): ExerciseCatalogMirrorRecord {
    return {
      clientUuid: 'ex-1',
      serverId: 3,
      name: '深蹲',
      part: '腿',
      exerciseType: '槓鈴',
      description: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: 'synced',
      updatedAt: '2026-01-01T00:00:00Z',
      ...overrides,
    }
  }

  it('回傳日期範圍內 distinct 的 session_titles／exercise_parts／exercises', () => {
    const records = [
      session({
        clientUuid: 's-a',
        title: '腿部訓練',
        sets: [set({ exerciseServerId: 3, exercisePart: '腿' })],
      }),
      session({
        clientUuid: 's-b',
        title: '腿部訓練',
        sets: [set({ exerciseServerId: 3, exercisePart: '腿' })],
      }),
      session({
        clientUuid: 's-c',
        title: '背部訓練',
        sets: [set({ exerciseServerId: 4, exercisePart: '背', exerciseName: '划船' })],
      }),
    ]

    const metadata = buildWorkoutFilterMetadata(
      records,
      [catalogRecord()],
      '2026-07-01',
      '2026-07-31',
    )

    expect(metadata.session_titles).toEqual(['腿部訓練', '背部訓練'])
    expect(metadata.exercise_parts).toEqual(['腿', '背'])
    expect(metadata.exercises.map((e) => e.id)).toEqual([3, 4])
  })

  it('exercise_type 從動作目錄快取解析，正數 id 用 serverId 比對，負數 id 用 clientUuid 雜湊比對', () => {
    const customId = localIdFromClientUuid('ex-custom')
    const records = [
      session({
        sets: [
          set({ exerciseServerId: 3 }),
          set({
            exerciseServerId: null,
            exerciseClientUuid: 'ex-custom',
            exerciseName: '自訂動作',
          }),
        ],
      }),
    ]
    const catalog = [
      catalogRecord({ clientUuid: 'ex-1', serverId: 3, exerciseType: '槓鈴' }),
      catalogRecord({ clientUuid: 'ex-custom', serverId: null, exerciseType: '自由重量' }),
    ]

    const metadata = buildWorkoutFilterMetadata(records, catalog, '2026-07-01', '2026-07-31')

    expect(metadata.exercises.find((e) => e.id === 3)?.exercise_type).toBe('槓鈴')
    expect(metadata.exercises.find((e) => e.id === customId)?.exercise_type).toBe('自由重量')
  })

  it('目錄快取找不到對應動作時 exercise_type 為 null', () => {
    const records = [session({ sets: [set({ exerciseServerId: 999 })] })]

    const metadata = buildWorkoutFilterMetadata(records, [], '2026-07-01', '2026-07-31')

    expect(metadata.exercises[0]?.exercise_type).toBeNull()
  })

  it('日期範圍外的紀錄不列入', () => {
    const records = [session({ startTime: '2026-06-01T04:00:00Z', title: '不在範圍內' })]

    const metadata = buildWorkoutFilterMetadata(records, [], '2026-07-01', '2026-07-31')

    expect(metadata.session_titles).toEqual([])
  })
})

describe('以現行動作目錄覆寫 Session 快照的名稱與部位', () => {
  function liveExercise(
    overrides: Partial<ExerciseCatalogMirrorRecord> = {},
  ): ExerciseCatalogMirrorRecord {
    return {
      clientUuid: 'ex-1',
      serverId: 3,
      name: '深蹲',
      part: '腿',
      exerciseType: null,
      description: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: 'synced',
      updatedAt: '2026-01-01T00:00:00Z',
      ...overrides,
    }
  }

  it('動作改名後儀表板與篩選選項都用目錄的新名稱', () => {
    const records = [session()]
    const catalog = [liveExercise({ name: '槓鈴深蹲' })]

    const dashboard = computeWorkoutDashboard(records, params(), catalog)
    const metadata = buildWorkoutFilterMetadata(records, catalog, '2026-07-01', '2026-07-31')

    expect(dashboard.parts_progress[0]?.exercises[0]?.exercise_name).toBe('槓鈴深蹲')
    expect(metadata.exercises[0]?.name).toBe('槓鈴深蹲')
  })

  it('部位變更後改歸新部位，部位篩選也以新部位為準', () => {
    const records = [session()]
    const catalog = [liveExercise({ part: '臀' })]

    const dashboard = computeWorkoutDashboard(records, params(), catalog)
    const byOldPart = computeWorkoutDashboard(records, params({ exercise_parts: ['腿'] }), catalog)
    const byNewPart = computeWorkoutDashboard(records, params({ exercise_parts: ['臀'] }), catalog)
    const metadata = buildWorkoutFilterMetadata(records, catalog, '2026-07-01', '2026-07-31')

    expect(dashboard.parts_progress.map((p) => p.part_name)).toEqual(['臀'])
    expect(byOldPart.parts_progress).toEqual([])
    expect(byNewPart.parts_progress).toHaveLength(1)
    expect(metadata.exercise_parts).toEqual(['臀'])
    expect(metadata.exercises[0]?.part).toBe('臀')
  })

  it('目錄的部位為 null 時歸入「其他」，不退回 Session 快照部位', () => {
    const dashboard = computeWorkoutDashboard([session()], params(), [liveExercise({ part: null })])

    expect(dashboard.parts_progress.map((p) => p.part_name)).toEqual(['其他'])
  })

  it('目錄找不到該動作時退回 Session 快照', () => {
    const records = [session({ sets: [set({ exerciseServerId: 999, exerciseName: '舊名稱' })] })]

    const dashboard = computeWorkoutDashboard(records, params(), [liveExercise()])

    expect(dashboard.parts_progress[0]?.part_name).toBe('腿')
    expect(dashboard.parts_progress[0]?.exercises[0]?.exercise_name).toBe('舊名稱')
  })

  it('離線自訂動作（clientUuid）也以目錄為準，exercise_id 維持原本的雜湊 id', () => {
    const records = [
      session({
        sets: [
          set({
            exerciseServerId: null,
            exerciseClientUuid: 'ex-custom',
            exerciseName: '舊自訂',
            exercisePart: '腿',
          }),
        ],
      }),
    ]
    const catalog = [
      liveExercise({ clientUuid: 'ex-custom', serverId: null, name: '新自訂', part: '背' }),
    ]

    const exercise = computeWorkoutDashboard(records, params(), catalog).parts_progress[0]
      ?.exercises[0]

    expect(exercise?.exercise_name).toBe('新自訂')
    expect(exercise?.exercise_id).toBe(localIdFromClientUuid('ex-custom'))
  })

  it('名稱與部位一致時結果與未提供目錄相同', () => {
    const records = [session()]

    expect(computeWorkoutDashboard(records, params(), [liveExercise()])).toEqual(
      computeWorkoutDashboard(records, params()),
    )
  })
})
