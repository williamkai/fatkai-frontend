import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'
import type { ComputedRef, Ref } from 'vue'

import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { ProfileSnapshotRecord } from '@/offline/storage/db'
import { readProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { SystemModuleCode } from '@/core/types'
import { todayTpeYmd } from '@/core/utils/date'
import { dedupeBodyMetricByDate } from '@/features/body-metric/offline/dedupeByDate'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import { useFoodCatalogSync } from '@/features/food-library/composables/useFoodCatalogSync'
import { getByClientUuid as getFoodByClientUuid } from '@/features/food-library/offline/mirrorRepository'
import {
  resolveFoodByNumericId,
  resolveOnlineFoodItemId,
} from '@/features/food-library/offline/pushQueue'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { dietLogAPI } from '../api'
import {
  buildDailyDietDashboard,
  recordToDietLogItem,
  selectDayRecords,
  type MacroRatioPreference,
} from '../offline/dashboardCompute'
import { mirrorTable, removeRecord, upsertFromServer } from '../offline/mirrorRepository'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import {
  calculateOfflineDietNutrients,
  scaleOfflineDietNutrients,
} from '../offline/nutritionCalculator'
import { toMirrorRecord } from '../offline/pullSync'
import { useDietLogSync } from './useDietLogSync'
import type { DietLogMirrorRecord } from '../offline/types'
import type {
  DailyDietDashboard,
  UpdateDietLogData,
  BatchCreateDietLogData,
  CreateDietLogData,
} from '../types'

export interface UseDietLogReturn {
  loading: Ref<boolean>
  dashboard: Ref<DailyDietDashboard | null>
  selectedDate: Ref<string>
  fetchDietData: () => Promise<void>
  updateLog: (id: number, data: UpdateDietLogData) => Promise<void>
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  deleteLog: (id: number) => Promise<boolean>
  /** 待同步（含卡住需使用者處理的 blocked）筆數，供畫面顯示「待同步 N 筆」與手動重試入口用，
   *  比照 BodyMetricView.vue。 */
  pendingCount: ComputedRef<number>
  isSyncing: Ref<boolean>
  syncNow: () => Promise<void>
}

export function useDietLog(): UseDietLogReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.DIET_LOG,
  )
  // 同 useAnalyticsInsights.ts 的雙模組閘門，對齊後端 /v1/diet-logs/dashboard 同時要求
  // DIET_LOG、BODY_METRIC 兩個模組權限：本地體態快照只在兩個模組都走本地讀取時才使用，
  // 避免兩邊同步狀態分歧（例如 BODY_METRIC 已同步且偏好讀 API）時，讀到不保證即時的本地鏡像。
  const bodyMetricSyncMode = useModuleSyncMode(SystemModuleCode.BODY_METRIC)
  const canUseLocalBodyMetric = computed(
    () => shouldUseLocalMirror.value && bodyMetricSyncMode.shouldReadLocalMirror.value,
  )
  const dietSync = useDietLogSync()
  const foodSync = useFoodCatalogSync()
  const authStore = useAuthStore()
  const { isPwaStandalone } = useIsPwaStandalone()
  const serverAvailabilityStore = useServerAvailabilityStore()

  const apiLoading = ref(false)
  const apiDashboard = ref<DailyDietDashboard | null>(null)
  const selectedDate = ref<string>(todayTpeYmd())

  const fetchGuard = useAsyncGuard()

  // 本地優先讀取：shouldUseLocalMirror 為 true 時訂閱本地鏡像，畫面永遠反映最新狀態，不用手動 refetch。
  const mirrorRecords = ref<DietLogMirrorRecord[]>([])
  const bodyMetricRecords = ref<BodyMetricMirrorRecord[]>([])
  const macroRatioPreference = ref<MacroRatioPreference | null>(null)
  const loadMacroRatioPreference = async (): Promise<void> => {
    const userUuid = authStore.user?.user_uuid
    const snapshot: ProfileSnapshotRecord | null = userUuid
      ? await readProfileSnapshot(userUuid)
      : null
    macroRatioPreference.value = snapshot
      ? {
          proteinRatio: snapshot.proteinRatio ?? 20,
          fatRatio: snapshot.fatRatio ?? 30,
          carbsRatio: snapshot.carbsRatio ?? 50,
        }
      : null
  }

  useLocalMirrorLiveQuery({
    enabled: shouldUseLocalMirror,
    query: () => offlineDb.dietLogMirror.toArray(),
    next: (records) => {
      mirrorRecords.value = records
    },
    errorMessage: '[diet-log] 讀取本地鏡像失敗',
    onSubscribe: () => void loadMacroRatioPreference(),
    // 頁面開著時切回線上：補抓所選日期的線上 dashboard
    onDisabled: () => void fetchDietData(),
  })

  useLocalMirrorLiveQuery({
    enabled: canUseLocalBodyMetric,
    query: () => offlineDb.bodyMetricMirror.toArray(),
    next: (records) => {
      bodyMetricRecords.value = records
    },
    errorMessage: '[diet-log] 讀取體態本地鏡像失敗',
  })

  /** 取「快照日期 <= selectedDate」裡最新的一筆，同後端 `get_latest_log(before_date=target_date)` */
  const localBodyMetricSnapshot = computed(() => {
    if (!canUseLocalBodyMetric.value) return null
    const target = selectedDate.value
    let latest: BodyMetricMirrorRecord | null = null
    // 排除待同步刪除，並同日去重（優先 serverId），與體重趨勢／洞察一致
    for (const record of dedupeBodyMetricByDate(bodyMetricRecords.value)) {
      if (record.recordDate > target) continue
      if (!latest || record.recordDate > latest.recordDate) latest = record
    }
    return latest ? { targetCalories: latest.targetCalories, tdee: latest.tdee } : null
  })

  const localDashboard = computed<DailyDietDashboard>(() => {
    const dayLogs = selectDayRecords(mirrorRecords.value, selectedDate.value).map(
      recordToDietLogItem,
    )
    return buildDailyDietDashboard(
      selectedDate.value,
      dayLogs,
      localBodyMetricSnapshot.value,
      macroRatioPreference.value,
    )
  })

  const dashboard = computed(() =>
    shouldUseLocalMirror.value ? localDashboard.value : apiDashboard.value,
  )
  const loading = computed(() => (shouldUseLocalMirror.value ? false : apiLoading.value))

  const fetchDietData = async () => {
    if (shouldUseLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    if (!selectedDate.value) return
    apiLoading.value = true
    try {
      const result = await fetchGuard.run(() =>
        dietLogAPI.getDashboard({ target_date: selectedDate.value }),
      )
      if (!result.ok) return
      if (result.value.result) {
        apiDashboard.value = result.value.data
      } else {
        // 業務失敗（2xx＋result:false）：清空，避免日期已切換、內容仍是前一天；與 catch 分支一致
        apiDashboard.value = null
        ElMessage.error(result.value.message || '載入資料失敗，請稍後再試')
      }
      apiLoading.value = false
    } catch (error) {
      apiDashboard.value = null
      showComposableApiErrorToast(error, '載入資料失敗，請稍後再試', {
        silentCodes: ['RES_NOT_FOUND'],
      })
      apiLoading.value = false
    }
  }

  async function resolveFoodForRecord(
    record: DietLogMirrorRecord,
  ): Promise<FoodCatalogMirrorRecord | null> {
    if (record.foodServerId != null) {
      const records = await foodSync.listOfflineByServerIds([record.foodServerId])
      return records.find((food) => food.serverId === record.foodServerId) ?? null
    }
    if (record.foodClientUuid != null) {
      return (await getFoodByClientUuid(record.foodClientUuid)) ?? null
    }
    return null
  }

  /** 本機合成負數 id 反查回 clientUuid，供 update/delete 使用 */
  async function resolveLogClientUuid(
    id: number,
    records: DietLogMirrorRecord[] = mirrorRecords.value,
  ): Promise<string | null> {
    return (
      records.find((r) => (r.serverId ?? localIdFromClientUuid(r.clientUuid)) === id)?.clientUuid ??
      null
    )
  }

  const createBatchLog = async (input: BatchCreateDietLogData): Promise<boolean> => {
    // 每筆都帶 client_uuid：線上送出、離線降級與使用者重試共用同一組，後端才能逐筆冪等去重
    const data: BatchCreateDietLogData = {
      ...input,
      items: input.items.map((item) => ({
        ...item,
        client_uuid: item.client_uuid ?? crypto.randomUUID(),
      })),
    }
    if (data.items.length === 0) {
      ElMessage.warning('請至少加入一筆食物')
      return false
    }
    if (data.items.length > DIET_LOG_BATCH_MAX_ITEMS) {
      ElMessage.warning(`單次最多送出 ${DIET_LOG_BATCH_MAX_ITEMS} 筆紀錄`)
      return false
    }

    /** 離線分支與「線上直送失敗時降級」共用：逐筆用本機目錄快取解析食物、寫入本機草稿。 */
    const createLocalDrafts = async (): Promise<boolean> => {
      const resolved: Array<{ item: CreateDietLogData; food: FoodCatalogMirrorRecord }> = []
      for (const item of data.items) {
        const food = await resolveFoodByNumericId(item.food_item_id)
        if (!food) {
          ElMessage.error('找不到該食物，請重新挑選')
          return false
        }
        resolved.push({ item, food })
      }
      // 逐筆寫入本機草稿沒有跨筆交易：中途失敗（例如 IndexedDB 配額不足）時，還原本次已存入的草稿，
      // 避免使用者看到部分紀錄、重試又重複建立
      const createdDraftIds: string[] = []
      try {
        for (const { item, food } of resolved) {
          const draftId = await dietSync.createOffline({
            recordAt: item.record_at ?? new Date().toISOString(),
            mealType: item.meal_type,
            servingCount: item.serving_count,
            food,
            clientUuid: item.client_uuid,
          })
          createdDraftIds.push(draftId)
        }
      } catch (error) {
        console.warn('[useDietLog] 離線批次建立失敗，還原已存入的草稿', error)
        for (const draftId of createdDraftIds) {
          try {
            await dietSync.deleteOffline(draftId)
          } catch (rollbackError) {
            console.warn('[useDietLog] 還原草稿失敗', draftId, rollbackError)
          }
        }
        ElMessage.error('離線儲存失敗，請重試（本次已存入的紀錄已還原）')
        return false
      }
      return true
    }

    if (!dietSync.shouldUseOnlinePath.value) {
      const ok = await createLocalDrafts()
      if (ok) ElMessage.success('成功記錄飲食！（本機儲存，未同步）')
      return ok
    }

    try {
      const resolvedItems: CreateDietLogData[] = []
      for (const item of data.items) {
        const foodItemId = await resolveOnlineFoodItemId(item.food_item_id)
        if (foodItemId == null) {
          ElMessage.error('找不到該食物，請重新挑選')
          return false
        }
        resolvedItems.push({ ...item, food_item_id: foodItemId })
      }

      const res = await dietLogAPI.createBatch({ ...data, items: resolvedItems })
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '新增紀錄失敗')
        return false
      }
      ElMessage.success('成功記錄飲食！')
      // create API 回應本身就是權威資料，本地優先模式直接映射寫入本機鏡像，不用再打一次 /sync。
      if (shouldUseLocalMirror.value) {
        // 伺服器已建立成功：本機鏡像寫入失敗不能回報成「新增失敗」（使用者重送會重複建立），
        // 改為提示本機尚未更新，下次同步會收斂
        try {
          for (const item of res.data) {
            await upsertFromServer(toMirrorRecord(item))
          }
        } catch (mirrorError) {
          console.warn('[useDietLog] 批次新增已成功，但本機鏡像更新失敗', mirrorError)
          ElMessage.warning('紀錄已新增，但本機資料尚未更新，稍後同步後會顯示')
        }
      }
      return true
    } catch (error) {
      // 網路正常但連不上伺服器（見 stores/serverAvailability.ts）：降級寫本機草稿，不讓這筆紀錄
      // 憑空消失；非 PWA 裝置沒有本機鏡像可寫，維持原本「顯示錯誤、不 fallback」的行為。
      if (isPwaStandalone.value && isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        const ok = await createLocalDrafts()
        if (ok) ElMessage.warning('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
        return ok
      }
      showComposableApiErrorToast(error, '新增紀錄失敗')
      return false
    }
  }

  const updateLog = async (id: number, data: UpdateDietLogData) => {
    const neverSynced = id < 0

    /** 離線分支與「線上直送失敗時降級」共用：改寫本機鏡像那一列（已同步過的話會轉成 pending_update）。 */
    const updateLocalDraft = async (): Promise<boolean> => {
      // 直接讀 Dexie：PWA 線上模式 liveQuery 未訂閱、mirrorRecords 為空，降級時不能靠它查找
      const records = await offlineDb.dietLogMirror.toArray()
      const clientUuid = await resolveLogClientUuid(id, records)
      const existing = clientUuid ? records.find((r) => r.clientUuid === clientUuid) : undefined
      if (!clientUuid || !existing) {
        ElMessage.error('找不到該筆紀錄')
        return false
      }
      const nextServingCount = data.serving_count ?? existing.servingCount
      let nutrients: ReturnType<typeof calculateOfflineDietNutrients> | undefined
      if (nextServingCount !== existing.servingCount) {
        // 比照後端 diet_log_service.update：一律以既有營養快照依新舊份數比例縮放，
        // 不用食物目前的營養素重算（食物之後被改過也不影響這筆紀錄）。
        nutrients =
          scaleOfflineDietNutrients(
            {
              loggedCalories: existing.loggedCalories,
              loggedProtein: existing.loggedProtein,
              loggedFat: existing.loggedFat,
              loggedCarbs: existing.loggedCarbs,
              loggedSodium: existing.loggedSodium,
            },
            existing.servingCount,
            nextServingCount,
          ) ?? undefined
        if (!nutrients) {
          // 舊份數不是正數、無法推算比例（沒有可用快照）：退回以食物目前的營養素計算
          const food = await resolveFoodForRecord(existing)
          if (food) nutrients = calculateOfflineDietNutrients(food, nextServingCount)
        }
      }
      await dietSync.updateOffline(clientUuid, {
        recordAt: data.record_at ?? existing.recordAt,
        mealType: data.meal_type ?? existing.mealType,
        servingCount: nextServingCount,
        ...nutrients,
      })
      return true
    }

    if (!dietSync.shouldUseOnlinePath.value || neverSynced) {
      const ok = await updateLocalDraft()
      if (ok) ElMessage.success('更新成功（本機儲存，未同步）')
      return
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態
    const mutation = shouldUseLocalMirror.value
      ? await beginOnlineMutation(mirrorTable, await resolveLogClientUuid(id))
      : null
    try {
      const response = await dietLogAPI.update(id, data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '更新失敗')
        return
      }
      ElMessage.success('更新成功')
      if (shouldUseLocalMirror.value) {
        await applyOnlineResponse(mirrorTable, mutation, toMirrorRecord(response.data))
      }
      await fetchDietData()
    } catch (error) {
      if (isPwaStandalone.value && isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        const ok = await updateLocalDraft()
        if (ok) ElMessage.warning('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
        return
      }
      showComposableApiErrorToast(error, '更新失敗')
    }
  }

  const deleteLog = async (id: number) => {
    const neverSynced = id < 0

    if (!dietSync.shouldUseOnlinePath.value || neverSynced) {
      return confirmAndDelete(
        async () => {
          const clientUuid = await resolveLogClientUuid(id)
          if (!clientUuid) return false
          await dietSync.deleteOffline(clientUuid)
          return true
        },
        {
          message: neverSynced
            ? '確定要刪除這筆紀錄嗎？數值將被扣除。'
            : '確定要刪除這筆紀錄嗎？（目前不會即時同步，將排入待同步刪除）',
          successMessage: neverSynced ? '已刪除紀錄' : '已排入待同步刪除',
        },
      )
    }

    return confirmAndDelete(
      async () => {
        const response = await dietLogAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除這筆紀錄嗎？數值將被扣除。',
        successMessage: '已刪除紀錄',
        afterSuccess: async () => {
          if (shouldUseLocalMirror.value) {
            const clientUuid = await resolveLogClientUuid(id)
            if (clientUuid) await removeRecord(clientUuid)
          }
          await fetchDietData()
        },
        onError: async (err) => {
          if (isPwaStandalone.value && isServerUnreachable(err)) {
            serverAvailabilityStore.markServerUnavailable()
            const clientUuid = await resolveLogClientUuid(
              id,
              await offlineDb.dietLogMirror.toArray(),
            )
            if (clientUuid) {
              await dietSync.deleteOffline(clientUuid)
              ElMessage.warning('目前連不上伺服器，已排入待同步刪除')
              return
            }
          }
          showComposableApiErrorToast(err, '刪除失敗')
        },
      },
    )
  }

  watch(selectedDate, () => fetchDietData(), { immediate: true })

  return {
    loading,
    dashboard,
    selectedDate,
    fetchDietData,
    updateLog,
    createBatchLog,
    deleteLog,
    pendingCount: dietSync.pendingCount,
    isSyncing: dietSync.isSyncing,
    syncNow: dietSync.syncNow,
  }
}
