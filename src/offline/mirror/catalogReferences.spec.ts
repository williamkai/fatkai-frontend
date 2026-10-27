import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'
import type {
  OfflineWorkoutSetInput,
  WorkoutSessionMirrorRecord,
} from '@/features/workout-log/offline/types'
import { offlineDb } from '@/offline/storage/db'
import {
  isExerciseReferencedLocally,
  isFoodReferencedLocally,
  listUsedExerciseServerIds,
  listUsedFoodServerIds,
} from './catalogReferences'

function workoutRow(
  overrides: Partial<WorkoutSessionMirrorRecord> = {},
): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'session-1',
    serverId: 42,
    title: '腿部訓練',
    note: null,
    startTime: '2026-07-25T04:00:00Z',
    endTime: '2026-07-25T05:00:00Z',
    sets: [],
    syncStatus: 'synced',
    ...overrides,
  }
}

function setRow(overrides: Partial<OfflineWorkoutSetInput> = {}): OfflineWorkoutSetInput {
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

function dietRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'log-1',
    serverId: 42,
    recordAt: '2026-07-25T04:00:00Z',
    mealType: 'lunch',
    servingCount: 2,
    foodServerId: 5,
    foodClientUuid: null,
    snapshotFoodName: '地瓜',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 200,
    loggedProtein: 4,
    loggedFat: 0.4,
    loggedCarbs: 48,
    loggedSodium: 12,
    syncStatus: 'synced',
    ...overrides,
  }
}

async function clearMirrors(): Promise<void> {
  await offlineDb.workoutSessionMirror.clear()
  await offlineDb.dietLogMirror.clear()
}

describe('catalogReferences', () => {
  beforeEach(clearMirrors)
  afterEach(clearMirrors)

  describe('isExerciseReferencedLocally', () => {
    it('掃描不同場次與巢狀 sets，找到指定 clientUuid 時回傳 true', async () => {
      await offlineDb.workoutSessionMirror.bulkPut([
        workoutRow({ clientUuid: 'session-1' }),
        workoutRow({
          clientUuid: 'session-2',
          serverId: null,
          syncStatus: 'pending_create',
          sets: [
            setRow(),
            setRow({ exerciseServerId: null, exerciseClientUuid: 'exercise-draft-1' }),
          ],
        }),
      ])

      expect(await isExerciseReferencedLocally('exercise-draft-1')).toBe(true)
    })

    it('空表、空 sets、不同 clientUuid 或僅有 serverId 都不視為引用', async () => {
      expect(await isExerciseReferencedLocally('missing')).toBe(false)
      await offlineDb.workoutSessionMirror.bulkPut([
        workoutRow({ clientUuid: 'session-1' }),
        workoutRow({
          clientUuid: 'session-2',
          sets: [
            setRow(),
            setRow({ exerciseServerId: null, exerciseClientUuid: 'another-exercise' }),
          ],
        }),
      ])

      expect(await isExerciseReferencedLocally('missing')).toBe(false)
    })
  })

  describe('listUsedExerciseServerIds', () => {
    it('沒有場次時回傳空 Set', async () => {
      expect(await listUsedExerciseServerIds()).toEqual(new Set<number>())
    })

    it('跨場次與 sets 去重，排除 pending_delete 與 null id，保留其他狀態的引用', async () => {
      await offlineDb.workoutSessionMirror.bulkPut([
        workoutRow({
          clientUuid: 'session-1',
          sets: [
            setRow({ exerciseServerId: 3 }),
            setRow({ exerciseServerId: 3 }),
            setRow({ exerciseServerId: null, exerciseClientUuid: 'exercise-draft-1' }),
          ],
        }),
        workoutRow({
          clientUuid: 'session-2',
          syncStatus: 'pending_update',
          sets: [setRow({ exerciseServerId: 3 }), setRow({ exerciseServerId: 7 })],
        }),
        workoutRow({
          clientUuid: 'session-3',
          syncStatus: 'pending_delete',
          sets: [setRow({ exerciseServerId: 99 })],
        }),
        workoutRow({ clientUuid: 'session-4' }),
      ])

      expect(await listUsedExerciseServerIds()).toEqual(new Set([3, 7]))
    })
  })

  describe('isFoodReferencedLocally', () => {
    it('找到指定 foodClientUuid 的飲食草稿時回傳 true', async () => {
      await offlineDb.dietLogMirror.bulkPut([
        dietRow({ clientUuid: 'log-1' }),
        dietRow({
          clientUuid: 'log-2',
          serverId: null,
          foodServerId: null,
          foodClientUuid: 'food-draft-1',
          syncStatus: 'pending_create',
        }),
      ])

      expect(await isFoodReferencedLocally('food-draft-1')).toBe(true)
    })

    it('空表、不同 foodClientUuid 或僅有 foodServerId 都不視為引用', async () => {
      expect(await isFoodReferencedLocally('missing')).toBe(false)
      await offlineDb.dietLogMirror.bulkPut([
        dietRow({ clientUuid: 'log-1' }),
        dietRow({
          clientUuid: 'log-2',
          serverId: null,
          foodServerId: null,
          foodClientUuid: 'another-food',
          syncStatus: 'pending_create',
        }),
      ])

      expect(await isFoodReferencedLocally('missing')).toBe(false)
    })
  })

  describe('listUsedFoodServerIds', () => {
    it('沒有飲食紀錄時回傳空 Set', async () => {
      expect(await listUsedFoodServerIds()).toEqual(new Set<number>())
    })

    it('跨紀錄去重，排除 pending_delete 與 null id，保留其他狀態的引用', async () => {
      await offlineDb.dietLogMirror.bulkPut([
        dietRow({ clientUuid: 'log-1', foodServerId: 5 }),
        dietRow({ clientUuid: 'log-2', foodServerId: 5 }),
        dietRow({ clientUuid: 'log-3', foodServerId: 7, syncStatus: 'pending_update' }),
        dietRow({ clientUuid: 'log-4', foodServerId: 99, syncStatus: 'pending_delete' }),
        dietRow({
          clientUuid: 'log-5',
          serverId: null,
          foodServerId: null,
          foodClientUuid: 'food-draft-1',
          syncStatus: 'pending_create',
        }),
      ])

      expect(await listUsedFoodServerIds()).toEqual(new Set([5, 7]))
    })
  })
})
