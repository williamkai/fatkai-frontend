import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'
import type { ComputedRef, Ref } from 'vue'

import { offlineDb } from '@/offline/storage/db'
import type { ProfileSnapshotRecord } from '@/offline/storage/db'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { SystemModuleCode } from '@/core/types'
import { todayTpeYmd } from '@/core/utils/date'
import type { BodyGoalType } from '@/features/body-metric/types'
import type {
  BodyMetricItem,
  BodyMetricListEntry,
  CreateBodyMetricData,
  UpdateBodyMetricData,
} from '../types'
import { mirrorTable, removeRecord } from '../offline/mirrorRepository'
import {
  applyOnlineResponse,
  beginOnlineMutation,
  type OnlineMutationHandle,
} from '@/offline/mirror/onlineMutation'
import { toMirrorRecord } from '../offline/pullSync'
import type { BodyMetricMirrorRecord, OfflineBodyMetricInput } from '../offline/types'
import { useBodyMetric } from './useBodyMetric'
import { useBodyMetricSync } from './useBodyMetricSync'

export interface UseBodyMetricPageReturn {
  selectedDate: Ref<string>
  currentChartRange: Ref<{ start: string; end: string }>
  sortedChartItems: ComputedRef<BodyMetricListEntry[]>
  latestItem: ComputedRef<BodyMetricItem | null>
  isLatestLoading: Ref<boolean>
  historyLoading: Ref<boolean>
  isRangeIncomplete: Ref<boolean>
  isDialogVisible: Ref<boolean>
  editingItem: Ref<BodyMetricItem | null>
  isFormSubmitting: Ref<boolean>
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用；建立/編輯/刪除的路徑分流請看 shouldUseOnlinePath 的說明改走 handleSubmit/handleDelete 內部邏輯 */
  isOnline: Ref<boolean>
  /** 使用者是否開啟「體態紀錄」的同步開關 */
  isSyncEnabled: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  pendingCount: ComputedRef<number>
  profileSnapshot: Ref<ProfileSnapshotRecord | null>
  /** 建立/編輯是否真的走線上 API（見 useBodyMetricSync.ts 的說明）；表單要不要強制身高／活動量必填看這個，不能只看 isOnline/isSyncEnabled */
  shouldUseOnlinePath: ComputedRef<boolean>
  /** 正在編輯的這筆從沒推送成功過（沒有伺服器 id），不管線上線下都只能先存本機，表單一樣要強制必填 */
  isEditingNeverSynced: ComputedRef<boolean>
  handleChartRangeChange: (range: { start: string; end: string }) => Promise<void>
  openDialog: (entry?: BodyMetricListEntry) => void
  handleSubmit: (data: CreateBodyMetricData | UpdateBodyMetricData) => Promise<void>
  handleDelete: (entry: BodyMetricListEntry) => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

/** 缺乏 profile 快照時的中性預設，僅影響尚未同步草稿的摘要卡外觀（badge 顏色／熱量缺口文字） */
const FALLBACK_GOAL_TYPE: BodyGoalType = 'maintain'
/** `item.id` 的哨兵值：這筆本地鏡像列還沒有伺服器 id（從未推送成功過） */
const NEVER_SYNCED_ID = 0

export function useBodyMetricPage(): UseBodyMetricPageReturn {
  // shouldUseLocalMirror === true（已安裝 PWA，或使用者手動選本機優先）：讀取一律走本地鏡像
  // liveQuery，不用 historyCtx 的 items/latestItem/fetchBodyMetrics/fetchLatestBodyMetric。
  // shouldUseLocalMirror === false（一般瀏覽器分頁，維持既有 API-primary 行為）：讀取改走
  // historyCtx 的 API 呼叫。兩種情況下 createMetric/updateMetric/deleteMetric（線上寫入路徑）
  // 都照樣用同一個 historyCtx——這個開關只影響「讀」，不影響「寫」，見 docs/local-mirror-sync-design.md。
  const historyCtx = useBodyMetric({ fetchListOnMount: false })
  const syncCtx = useBodyMetricSync()
  const { isPwaStandalone } = useIsPwaStandalone()
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.BODY_METRIC,
  )

  const selectedDate = ref(todayTpeYmd())
  const currentChartRange = ref({ start: '', end: '' })

  const handleChartRangeChange = async (range: { start: string; end: string }): Promise<void> => {
    currentChartRange.value = range
    if (!shouldUseLocalMirror.value) {
      historyCtx.setDateRange(range.start, range.end)
      await historyCtx.fetchBodyMetrics()
    }
  }

  // 本地優先讀取：畫面永遠讀本地鏡像，Pull sync／push 成功都會直接反映在這裡，不用手動 refetch。
  const mirrorRecords = ref<BodyMetricMirrorRecord[]>([])

  const fetchLatestForSelectedDate = async (): Promise<void> => {
    historyCtx.queryLatestParams.as_of_date = selectedDate.value
    await historyCtx.fetchLatestBodyMetric()
  }

  useLocalMirrorLiveQuery({
    enabled: shouldUseLocalMirror,
    query: () => offlineDb.bodyMetricMirror.toArray(),
    next: (records) => {
      mirrorRecords.value = records
    },
    errorMessage: '[body-metric] 讀取本地鏡像失敗',
    // 頁面開著時切回線上：補抓目前圖表區間與摘要，不然畫面停在從未抓過的線上資料
    onDisabled: () => {
      const { start, end } = currentChartRange.value
      if (start && end) {
        historyCtx.setDateRange(start, end)
        void historyCtx.fetchBodyMetrics()
      }
      void fetchLatestForSelectedDate()
    },
  })

  onMounted(() => {
    if (!shouldUseLocalMirror.value) void fetchLatestForSelectedDate()
  })

  watch(selectedDate, () => {
    if (shouldUseLocalMirror.value) return
    void fetchLatestForSelectedDate()
  })

  const recordToEntry = (record: BodyMetricMirrorRecord): BodyMetricListEntry => ({
    key: record.clientUuid,
    clientUuid: record.clientUuid,
    syncStatus: record.syncStatus,
    item: {
      id: record.serverId ?? NEVER_SYNCED_ID,
      client_uuid: record.clientUuid,
      record_date: record.recordDate,
      weight: record.weight,
      height: record.height,
      body_fat: record.bodyFat,
      activity_level: record.activityLevel,
      bmr: record.bmr,
      tdee: record.tdee,
      goal_type: record.goalType ?? FALLBACK_GOAL_TYPE,
      calorie_offset: record.calorieOffset ?? 0,
      target_calories: record.targetCalories,
      updated_at: '',
    },
  })

  /** API 回來的都是伺服器權威資料，包成跟本地鏡像 entry 一致的形狀供 sortedChartItems 共用 */
  const itemToEntry = (item: BodyMetricItem): BodyMetricListEntry => ({
    key: item.client_uuid,
    clientUuid: item.client_uuid,
    syncStatus: 'synced',
    item,
  })

  const allEntries = computed(() =>
    shouldUseLocalMirror.value
      ? mirrorRecords.value.map(recordToEntry)
      : historyCtx.items.value.map(itemToEntry),
  )

  const sortedChartItems = computed(() => {
    const { start, end } = currentChartRange.value
    return allEntries.value
      .filter(
        (entry) =>
          !start || !end || (entry.item.record_date >= start && entry.item.record_date <= end),
      )
      .sort((a, b) => a.item.record_date.localeCompare(b.item.record_date))
  })

  /** LOCF：selectedDate（含）以前最新的一筆，本地鏡像已經是合併後的完整視圖，不用另外處理草稿優先顯示。
   *  待同步刪除的紀錄只留在列表供使用者看到／撤回，不參與計算。
   *  cloud 模式改用 historyCtx 自己的 get_latest API（同一套 LOCF 語意，伺服器算）。 */
  const latestItem = computed<BodyMetricItem | null>(() => {
    if (!shouldUseLocalMirror.value) return historyCtx.latestItem.value

    const candidates = allEntries.value.filter(
      (entry) =>
        entry.syncStatus !== 'pending_delete' && entry.item.record_date <= selectedDate.value,
    )
    if (candidates.length === 0) return null
    return candidates.reduce((latest, entry) =>
      entry.item.record_date > latest.item.record_date ? entry : latest,
    ).item
  })

  /** 線上直送寫入成功後，create/update API 回應本身就是權威資料，直接映射寫入本機鏡像即可，
   *  不需要再打一次 /sync 整批拉回來；非本地優先模式則維持原本重抓列表的行為。 */
  const applyOnlineWriteResult = async (
    item: BodyMetricItem | null,
    mutation: OnlineMutationHandle | null = null,
  ): Promise<void> => {
    if (!item) return
    if (shouldUseLocalMirror.value) {
      // 編輯有版本憑證：回應晚到時不蓋掉較新的本機狀態、不讓已刪除的列復活
      await applyOnlineResponse(mirrorTable, mutation, toMirrorRecord(item))
      return
    }
    await refreshAfterOnlineWrite()
  }

  /** 非鏡像模式沒有 liveQuery：列表與頂部「最新一筆」摘要是兩份獨立資料，寫入後都要重抓。 */
  const refreshAfterOnlineWrite = async (): Promise<void> => {
    await historyCtx.fetchBodyMetrics()
    await fetchLatestForSelectedDate()
  }

  const isDialogVisible = ref(false)
  const editingItem = ref<BodyMetricItem | null>(null)
  const editingClientUuid = ref<string | null>(null)
  const isFormSubmitting = ref(false)

  // 「新增」表單開啟期間重試共用同一個 client_uuid，成功或重新開啟才換新
  let pendingCreateClientUuid: string | null = null

  const openDialog = (entry?: BodyMetricListEntry): void => {
    editingItem.value = entry?.item ?? null
    editingClientUuid.value = entry?.clientUuid ?? null
    pendingCreateClientUuid = null
    isDialogVisible.value = true
  }

  /** 依表單資料組出離線草稿輸入；不做必填驗證（要求必填的地方各自呼叫前檢查） */
  const buildOfflineInput = (
    data: CreateBodyMetricData | UpdateBodyMetricData,
  ): OfflineBodyMetricInput => ({
    recordDate:
      ('record_date' in data && data.record_date) ||
      editingItem.value?.record_date ||
      selectedDate.value,
    weight: data.weight ?? 0,
    height: data.height ?? null,
    bodyFat: data.body_fat ?? null,
    activityLevel: data.activity_level ?? null,
  })

  const handleSubmit = async (data: CreateBodyMetricData | UpdateBodyMetricData): Promise<void> => {
    if (isFormSubmitting.value) return
    isFormSubmitting.value = true
    if (!editingItem.value) {
      pendingCreateClientUuid ??=
        ('client_uuid' in data ? data.client_uuid : undefined) ?? crypto.randomUUID()
    }
    const createClientUuid = editingItem.value ? undefined : (pendingCreateClientUuid ?? undefined)
    try {
      // 這筆從沒推送成功過（沒有伺服器 id）：伺服器上沒有對應資源可 PATCH，不管線上線下都只能先存本機。
      const neverSynced = editingItem.value?.id === NEVER_SYNCED_ID

      if (syncCtx.shouldUseOnlinePath.value && !neverSynced) {
        let networkDown = false
        // 非 PWA standalone 沒有正當理由持有本機資料：不註冊斷線回呼，讓 API 失敗直接顯示錯誤，
        // 不 fallback 寫本地（見 useBodyMetricSync.ts 的 shouldUseOnlinePath 說明）。
        const mutationOptions = isPwaStandalone.value
          ? {
              onNetworkDown: () => {
                networkDown = true
              },
            }
          : undefined
        const mutation =
          editingItem.value && shouldUseLocalMirror.value
            ? await beginOnlineMutation(mirrorTable, editingClientUuid.value)
            : null
        const savedItem = editingItem.value
          ? await historyCtx.updateMetric(editingItem.value.id, data, mutationOptions)
          : await historyCtx.createMetric(
              { ...data, client_uuid: createClientUuid } as CreateBodyMetricData,
              mutationOptions,
            )

        if (savedItem) {
          await applyOnlineWriteResult(savedItem, mutation)
          isDialogVisible.value = false
          return
        }

        // 連線瞬間失敗（後端連不到，但瀏覽器仍判斷有網路）：降級存本機，不強制要求 height/activity_level
        // ——沿用線上表單本來的可選欄位，恢復連線後由伺服器照常做欄位繼承。
        if (networkDown) {
          const fallbackInput = buildOfflineInput(data)
          if (editingClientUuid.value) {
            const queued = await syncCtx.updateOffline(editingClientUuid.value, fallbackInput)
            if (!queued) {
              // 這筆由 API 顯示、尚未 pull 到本機鏡像：沒有寫入任何東西，保留表單讓使用者稍後重試
              ElMessage.error(
                '目前連不上伺服器，且這筆紀錄尚未同步到本機，無法先存本機，請稍後再試',
              )
              return
            }
          } else {
            await syncCtx.createOffline(fallbackInput, createClientUuid)
          }
          ElMessage.warning('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
          isDialogVisible.value = false
        }
        return
      }

      // 離線路徑（真的離線、已關閉同步開關，或這筆本來就還沒推送過）：
      // height/activity_level 由 Dialog 已驗證必填，這裡是最後一道防線
      if (data.height == null || !data.activity_level) {
        ElMessage.warning('目前不會即時同步，身高與活動量為必填')
        return
      }
      const offlineInput = buildOfflineInput(data)

      if (editingClientUuid.value) {
        await syncCtx.updateOffline(editingClientUuid.value, offlineInput)
      } else {
        await syncCtx.createOffline(offlineInput, createClientUuid)
      }
      isDialogVisible.value = false
    } finally {
      if (!isDialogVisible.value) pendingCreateClientUuid = null
      isFormSubmitting.value = false
    }
  }

  const handleDelete = async (entry: BodyMetricListEntry): Promise<void> => {
    const neverSynced = entry.item.id === NEVER_SYNCED_ID

    if (!syncCtx.shouldUseOnlinePath.value || neverSynced) {
      await confirmAndDelete(() => syncCtx.deleteOffline(entry.clientUuid), {
        message: neverSynced
          ? '確定要刪除這筆體態紀錄嗎？'
          : '確定要刪除這筆體態紀錄嗎？（目前不會即時同步，將排入待同步刪除）',
        successMessage: neverSynced ? '已刪除' : '已排入待同步刪除',
      })
      return
    }

    let networkDown = false
    const isDeleted = await historyCtx.deleteMetric(
      entry.item.id,
      isPwaStandalone.value
        ? {
            onNetworkDown: () => {
              networkDown = true
            },
          }
        : undefined,
    )
    if (isDeleted) {
      if (shouldUseLocalMirror.value) {
        await removeRecord(entry.clientUuid)
      } else {
        await refreshAfterOnlineWrite()
      }
      return
    }
    if (networkDown) {
      const queued = await syncCtx.deleteOffline(entry.clientUuid)
      if (!queued) {
        ElMessage.error(
          '目前連不上伺服器，且這筆紀錄尚未同步到本機，無法排入待同步刪除，請稍後再試',
        )
        return
      }
      ElMessage.warning('目前連不上伺服器，已排入待同步刪除')
    }
  }

  // 本機模式的資料由 liveQuery 即時提供，同步中照常顯示；同步狀態只由待同步列呈現（比照 workout-log）。
  const isLatestLoading = computed(() =>
    shouldUseLocalMirror.value ? false : historyCtx.isLatestLoading.value,
  )
  const historyLoading = computed(() =>
    shouldUseLocalMirror.value ? false : historyCtx.loading.value,
  )
  const isRangeIncomplete = computed(() =>
    shouldUseLocalMirror.value ? false : historyCtx.isRangeIncomplete.value,
  )

  return {
    selectedDate,
    currentChartRange,
    sortedChartItems,
    latestItem,
    isLatestLoading,
    historyLoading,
    isRangeIncomplete,
    isDialogVisible,
    editingItem,
    isFormSubmitting,
    isOnline: syncCtx.isOnline,
    isSyncEnabled: syncCtx.isSyncEnabled,
    isSyncing: syncCtx.isSyncing,
    pendingCount: syncCtx.pendingCount,
    profileSnapshot: syncCtx.profileSnapshot,
    shouldUseOnlinePath: syncCtx.shouldUseOnlinePath,
    isEditingNeverSynced: computed(() => editingItem.value?.id === NEVER_SYNCED_ID),
    handleChartRangeChange,
    openDialog,
    handleSubmit,
    handleDelete,
    syncNow: syncCtx.syncNow,
    retryBlocked: syncCtx.retryBlocked,
  }
}
