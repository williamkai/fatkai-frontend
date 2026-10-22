import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'
import type { ComputedRef, Ref } from 'vue'

import { HISTORY_RANGE_MAX_ITEMS, HISTORY_RANGE_PAGE_SIZE } from '@/core/utils/paginatedFetch'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { CatalogSyncDisabledError } from '@/offline/mirror/catalogSyncDisabledError'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { SystemModuleCode } from '@/core/types'
import { formatDateLocal, todayTpeYmd, toTpeCalendarDateYmd } from '@/core/utils/date'
import { fetchPaginatedRange } from '@/core/utils/paginatedFetch'
import {
  resolveExerciseByNumericId,
  resolveOnlineExerciseId,
} from '@/features/exercise-library/offline/pushQueue'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { workoutLogAPI } from '../api'
import { mirrorTable, removeRecord, upsertFromServer } from '../offline/mirrorRepository'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { toMirrorRecord } from '../offline/pullSync'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from '../offline/types'
import type {
  CreateWorkoutLogData,
  CreateWorkoutSetData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
  ViewMode,
} from '../types'
import { useWorkoutLogSync } from './useWorkoutLogSync'

const RANGE_INCOMPLETE_MESSAGE = `此區間超過可載入上限（${HISTORY_RANGE_MAX_ITEMS}），僅顯示部分紀錄，請縮小日期範圍`
/** 自訂區間清單（非 week/month 卡片檢視）每頁筆數，避免最多 HISTORY_RANGE_MAX_ITEMS 筆一次全部塞進 DOM */
export const CUSTOM_LOG_LIST_PAGE_SIZE = 20

export interface UseWorkoutLogReturn {
  loading: Ref<boolean>
  logs: Ref<WorkoutLogItem[]>
  total: Ref<number>
  isRangeIncomplete: Ref<boolean>
  /** 自訂區間清單目前頁（week/month 檢視不使用） */
  customListPage: Ref<number>
  /** logs 依 customListPage 分頁後的子集，供自訂區間清單 v-for 使用 */
  customPagedLogs: Ref<WorkoutLogItem[]>
  viewMode: Ref<ViewMode>
  anchorDate: Ref<Date>
  keyword: Ref<string>
  dateRange: Ref<{ start: string; end: string }>
  fetchWorkoutLogs: () => Promise<void>
  navigateDate: (direction: -1 | 1) => void
  createLog: (data: CreateWorkoutLogData) => Promise<boolean>
  updateLog: (id: number, data: UpdateWorkoutLogData, clientUuid?: string) => Promise<boolean>
  deleteLog: (id: number, clientUuid?: string) => Promise<boolean>
  isSessionManagerOpen: Ref<boolean>
  isSubmitting: Ref<boolean>
  editingLog: Ref<WorkoutLogItem | null>
  targetDate: Ref<string>
  defaultTitle: Ref<string>
  startWorkout: () => void
  handleQuickCreate: (dateStr: string, title?: string) => void
  openEditSession: (log: WorkoutLogItem) => void
  handleSessionSubmit: (data: CreateWorkoutLogData) => Promise<void>
  handleDateRangeUpdate: (newRange: { start: string; end: string }) => void
  /** 待同步（含卡住需使用者處理的 blocked）筆數，供畫面顯示「待同步 N 筆」與手動重試入口用，比照 useDietLog */
  pendingCount: ComputedRef<number>
  isSyncing: Ref<boolean>
  syncNow: () => Promise<void>
}

function computeTotalVolume(sets: WorkoutSessionMirrorRecord['sets']): number {
  return sets.reduce((sum, s) => sum + s.weight * s.reps, 0)
}

/** 本機鏡像沒有真正的伺服器 id：用 clientUuid 雜湊出的穩定負數合成 id 頂替，天生跟其他草稿不會撞號 */
export function recordToItem(record: WorkoutSessionMirrorRecord): WorkoutLogItem {
  const id = record.serverId ?? localIdFromClientUuid(record.clientUuid)
  return {
    id,
    client_uuid: record.clientUuid,
    user_id: 0,
    title: record.title,
    note: record.note,
    start_time: record.startTime,
    end_time: record.endTime,
    total_volume: computeTotalVolume(record.sets),
    // duration_minutes 留 null：既有 workoutDuration.ts 的 getWorkoutDurationMinutes 本來就會
    // 用 start_time/end_time 推算，不用在這裡重算一次。
    duration_minutes: null,
    sets: record.sets.map((set, index) => ({
      id: 0,
      session_id: id,
      exercise_id:
        set.exerciseServerId ??
        (set.exerciseClientUuid ? localIdFromClientUuid(set.exerciseClientUuid) : 0),
      set_order: index,
      weight: set.weight,
      reps: set.reps,
      rpe: set.rpe,
      rest_seconds: set.restSeconds,
      exercise_name: set.exerciseName,
      exercise_part: set.exercisePart,
    })),
    updated_at: '',
  }
}

/** 訓練依賴尚未同步的自訂動作、而動作庫同步已關閉時的提示（M-030） */
function unsyncedExerciseMessage(error: CatalogSyncDisabledError, outcome: string): string {
  return `這場訓練用到尚未同步的動作「${error.itemName}」，動作庫同步已關閉，${outcome}；請開啟動作庫同步或改用已同步的動作`
}

export function useWorkoutLog(): UseWorkoutLogReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.WORKOUT_LOG,
  )
  const workoutSync = useWorkoutLogSync()
  const { isPwaStandalone } = useIsPwaStandalone()
  const serverAvailabilityStore = useServerAvailabilityStore()

  const apiLoading = ref(false)
  const apiLogs = ref<WorkoutLogItem[]>([])
  const apiTotal = ref(0)
  const apiIsRangeIncomplete = ref(false)

  const viewMode = ref<ViewMode>('week')
  // 「今天」以台北曆日為準；anchorDate 只取年月日，用該日期的本地午夜表示
  const [tpeYear, tpeMonth, tpeDay] = todayTpeYmd().split('-').map(Number) as [
    number,
    number,
    number,
  ]
  const anchorDate = ref(new Date(tpeYear, tpeMonth - 1, tpeDay))
  const keyword = ref('')

  const dateRange = ref({ start: '', end: '' })

  const fetchGuard = useAsyncGuard()

  const calculateRange = (mode: ViewMode, dateObj: Date): { start: string; end: string } => {
    const d = new Date(dateObj)
    const year = d.getFullYear()
    const month = d.getMonth()
    const date = d.getDate()
    const day = d.getDay()

    if (mode === 'week') {
      const diffToMon = day === 0 ? -6 : 1 - day
      const monday = new Date(year, month, date + diffToMon)
      const sunday = new Date(year, month, date + diffToMon + 6)
      return { start: formatDateLocal(monday), end: formatDateLocal(sunday) }
    } else if (mode === 'month') {
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      return { start: formatDateLocal(firstDay), end: formatDateLocal(lastDay) }
    }
    return { start: dateRange.value.start, end: dateRange.value.end }
  }

  // 本地優先讀取：shouldUseLocalMirror 為 true 時訂閱本地鏡像，畫面永遠反映最新狀態，不用手動 refetch。
  const mirrorRecords = ref<WorkoutSessionMirrorRecord[]>([])

  useLocalMirrorLiveQuery({
    enabled: shouldUseLocalMirror,
    query: () => offlineDb.workoutSessionMirror.toArray(),
    next: (records) => {
      mirrorRecords.value = records
    },
    errorMessage: '[workout-log] 讀取本地鏡像失敗',
    // 頁面開著時切回線上：補抓目前區間的線上紀錄
    onDisabled: () => void fetchWorkoutLogs(),
  })

  const localFilteredLogs = computed<WorkoutLogItem[]>(() => {
    const { start, end } = dateRange.value
    const kw = keyword.value.trim().toLowerCase()
    return mirrorRecords.value
      .filter((record) => record.syncStatus !== 'pending_delete') // 使用者已刪除，等同步送出
      .map(recordToItem)
      .filter((item) => {
        if (start && end) {
          const dateKey = toTpeCalendarDateYmd(item.start_time)
          if (!dateKey || dateKey < start || dateKey > end) return false
        }
        if (kw) {
          const haystack = `${item.title ?? ''} ${item.note ?? ''}`.toLowerCase()
          if (!haystack.includes(kw)) return false
        }
        return true
      })
      .sort((a, b) => b.start_time.localeCompare(a.start_time))
  })

  const logs = computed(() =>
    shouldUseLocalMirror.value ? localFilteredLogs.value : apiLogs.value,
  )
  const total = computed(() =>
    shouldUseLocalMirror.value ? localFilteredLogs.value.length : apiTotal.value,
  )
  const loading = computed(() => (shouldUseLocalMirror.value ? false : apiLoading.value))
  const isRangeIncomplete = computed(() =>
    shouldUseLocalMirror.value ? false : apiIsRangeIncomplete.value,
  )

  // 自訂區間清單（非 week/month 卡片檢視）在畫面端分頁：logs 最多已載入 HISTORY_RANGE_MAX_ITEMS
  // 筆到記憶體，一次全部渲染成 BaseCard 在手機上會卡頓，見 known-design 之外新增的 L02 修復。
  const customListPage = ref(1)
  const customPagedLogs = computed(() => {
    const start = (customListPage.value - 1) * CUSTOM_LOG_LIST_PAGE_SIZE
    return logs.value.slice(start, start + CUSTOM_LOG_LIST_PAGE_SIZE)
  })
  // 條件變動才回第 1 頁；背景同步（liveQuery）更新 logs 時保留目前頁碼，只在超出總頁數時收斂
  watch([dateRange, keyword, viewMode], () => {
    customListPage.value = 1
  })
  watch(logs, (next) => {
    const maxPage = Math.max(1, Math.ceil(next.length / CUSTOM_LOG_LIST_PAGE_SIZE))
    if (customListPage.value > maxPage) customListPage.value = maxPage
  })

  const fetchWorkoutLogs = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉

    apiLoading.value = true
    let current = true
    try {
      const params: WorkoutLogQueryParams = {
        start_date: dateRange.value.start,
        end_date: dateRange.value.end,
        keyword: keyword.value,
      }

      if (viewMode.value === 'custom' && (!params.start_date || !params.end_date)) {
        apiLoading.value = false
        return
      }

      const guarded = await fetchGuard.run((isStale) =>
        fetchPaginatedRange<WorkoutLogItem>({
          maxItems: HISTORY_RANGE_MAX_ITEMS,
          perPage: HISTORY_RANGE_PAGE_SIZE,
          isStale,
          fetchPage: async (page, perPage) => {
            const res = await workoutLogAPI.list({ ...params, page, per_page: perPage })
            if (!res.result || !res.data) {
              throw new Error(res.message || '載入資料失敗')
            }
            return res.data
          },
        }),
      )
      current = guarded.ok
      if (!guarded.ok || guarded.value === null) return

      const result = guarded.value
      apiLogs.value = result.items
      apiTotal.value = result.total
      apiIsRangeIncomplete.value = result.incomplete
      if (result.incomplete) {
        ElMessage.warning(RANGE_INCOMPLETE_MESSAGE)
      }
    } catch (error) {
      apiLogs.value = []
      apiTotal.value = 0
      apiIsRangeIncomplete.value = false
      showComposableApiErrorToast(error, '載入資料失敗，請稍後再試', {
        silentCodes: ['RES_NOT_FOUND'],
      })
    } finally {
      if (current) {
        apiLoading.value = false
      }
    }
  }

  watch(
    [viewMode, anchorDate],
    ([newMode, newAnchor]) => {
      if (newMode !== 'custom') {
        dateRange.value = calculateRange(newMode, newAnchor)
        void fetchWorkoutLogs()
      } else if (dateRange.value.start && dateRange.value.end) {
        // 自訂模式：沿用目前區間（由週/月帶入）拉資料；勿與 Toolbar 的 viewMode→search 重複觸發
        void fetchWorkoutLogs()
      }
    },
    { immediate: true },
  )

  const navigateDate = (direction: -1 | 1): void => {
    if (viewMode.value === 'custom') return

    const d = new Date(anchorDate.value)
    if (viewMode.value === 'week') {
      d.setDate(d.getDate() + direction * 7)
    } else if (viewMode.value === 'month') {
      // 先移到月初，避免 1/31 往後切月時溢位跳到 3 月
      d.setDate(1)
      d.setMonth(d.getMonth() + direction)
    }
    anchorDate.value = d
  }

  /** exercise_id > 0：真正的伺服器 id；< 0：本機合成 id，反查目錄快取取得 clientUuid／顯示快照。
   *  底層查找收斂進 exercise-library 的 catalogStack（見該檔案開頭說明），這裡只負責投影成
   *  離線草稿需要的欄位形狀——正數分支刻意不帶 exerciseClientUuid（線上直送不需要靠它反查）。 */
  async function resolveExerciseRef(exerciseId: number): Promise<{
    exerciseServerId: number | null
    exerciseClientUuid: string | null
    exerciseName: string | null
    exercisePart: string | null
  }> {
    const match = await resolveExerciseByNumericId(exerciseId)
    return {
      exerciseServerId: exerciseId > 0 ? exerciseId : (match?.serverId ?? null),
      exerciseClientUuid: exerciseId > 0 ? null : match ? match.clientUuid : null,
      exerciseName: match?.name ?? null,
      exercisePart: match?.part ?? null,
    }
  }

  async function toOfflineInput(data: {
    title?: string | null
    note?: string | null
    start_time: string
    end_time?: string | null
    sets?: CreateWorkoutSetData[]
  }): Promise<OfflineWorkoutSessionInput> {
    const sets = []
    for (const set of data.sets ?? []) {
      const ref = await resolveExerciseRef(set.exercise_id)
      sets.push({
        exerciseServerId: ref.exerciseServerId,
        exerciseClientUuid: ref.exerciseClientUuid,
        exerciseName: ref.exerciseName,
        exercisePart: ref.exercisePart,
        weight: set.weight ?? 0,
        reps: set.reps,
        rpe: set.rpe ?? null,
        restSeconds: set.rest_seconds ?? null,
      })
    }
    return {
      title: data.title ?? null,
      note: data.note ?? null,
      startTime: data.start_time,
      endTime: data.end_time ?? null,
      sets,
    }
  }

  /** 以穩定 clientUuid 優先定位；背景同步取得 serverId 後，舊合成 id 仍是同一列的別名。 */
  async function resolveSessionClientUuid(id: number, clientUuid?: string): Promise<string | null> {
    return (
      mirrorRecords.value.find((record) =>
        clientUuid
          ? record.clientUuid === clientUuid
          : record.serverId === id || localIdFromClientUuid(record.clientUuid) === id,
      )?.clientUuid ?? null
    )
  }

  /** 離線分支與「線上直送失敗時降級」共用 */
  const createLocalDraft = async (data: CreateWorkoutLogData): Promise<boolean> => {
    try {
      const offlineInput = await toOfflineInput(data)
      await workoutSync.createOffline(offlineInput, data.client_uuid)
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '本機儲存失敗')
      return false
    }
  }

  const createLog = async (input: CreateWorkoutLogData): Promise<boolean> => {
    // 同一次建立的線上送出、離線降級與使用者重試必須共用同一個 client_uuid（L-083、L-091）
    const data: CreateWorkoutLogData = {
      ...input,
      client_uuid: input.client_uuid ?? crypto.randomUUID(),
    }
    if (!workoutSync.shouldUseOnlinePath.value) {
      const ok = await createLocalDraft(data)
      if (ok) ElMessage.success('訓練紀錄已儲存（本機儲存，未同步）')
      return ok
    }

    try {
      const resolvedSets: CreateWorkoutSetData[] = []
      for (const set of data.sets ?? []) {
        const exerciseId = await resolveOnlineExerciseId(set.exercise_id)
        if (exerciseId == null) {
          ElMessage.error('找不到該動作，請重新挑選')
          return false
        }
        resolvedSets.push({ ...set, exercise_id: exerciseId })
      }

      const response = await workoutLogAPI.create({ ...data, sets: resolvedSets })
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '儲存失敗')
        return false
      }
      ElMessage.success('訓練紀錄已儲存！💪')
      if (shouldUseLocalMirror.value) {
        // 伺服器已建立成功：本機鏡像寫入失敗不能回報成「儲存失敗」（使用者重送會重複建立），
        // 改為提示本機尚未更新，下次同步會收斂（FE-36，比照 useDietLog）
        try {
          await upsertFromServer(toMirrorRecord(response.data))
        } catch (mirrorError) {
          console.warn('[useWorkoutLog] 新增已成功，但本機鏡像更新失敗', mirrorError)
          ElMessage.warning('訓練紀錄已儲存，但本機資料尚未更新，稍後同步後會顯示')
        }
      }
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      if (error instanceof CatalogSyncDisabledError) {
        // 動作庫同步已關閉，不代為上傳尚未同步的自訂動作（建立動作會產生公開項目）：先存本機草稿並說明（M-030）
        const ok = await createLocalDraft(data)
        if (ok) ElMessage.warning(unsyncedExerciseMessage(error, '已先存在本機'))
        return ok
      }
      if (isPwaStandalone.value && isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        const ok = await createLocalDraft(data)
        if (ok) ElMessage.warning('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
        return ok
      }
      showComposableApiErrorToast(error, '儲存失敗')
      return false
    }
  }

  /** 離線分支與「線上直送失敗時降級」共用 */
  const updateLocalDraft = async (
    id: number,
    data: UpdateWorkoutLogData,
    identity?: string,
  ): Promise<boolean> => {
    const clientUuid = await resolveSessionClientUuid(id, identity)
    const existing = clientUuid
      ? mirrorRecords.value.find((r) => r.clientUuid === clientUuid)
      : undefined
    if (!clientUuid || !existing) {
      ElMessage.error('找不到該訓練紀錄')
      return false
    }
    const offlineInput = await toOfflineInput({
      title: data.title !== undefined ? data.title : existing.title,
      note: data.note !== undefined ? data.note : existing.note,
      start_time: data.start_time ?? existing.startTime,
      end_time: data.end_time !== undefined ? data.end_time : existing.endTime,
      sets:
        data.sets ??
        existing.sets.map((set) => ({
          exercise_id:
            set.exerciseServerId ??
            (set.exerciseClientUuid ? localIdFromClientUuid(set.exerciseClientUuid) : 0),
          weight: set.weight,
          reps: set.reps,
          rpe: set.rpe,
          rest_seconds: set.restSeconds,
        })),
    })
    await workoutSync.updateOffline(clientUuid, offlineInput)
    return true
  }

  const updateLog = async (
    id: number,
    data: UpdateWorkoutLogData,
    clientUuid?: string,
  ): Promise<boolean> => {
    const neverSynced = id < 0

    if (!workoutSync.shouldUseOnlinePath.value || neverSynced) {
      const ok = await updateLocalDraft(id, data, clientUuid)
      if (ok) ElMessage.success('訓練紀錄已更新（本機儲存，未同步）')
      return ok
    }

    try {
      // data.sets：undefined 或 null 都代表不動 sets（後端對 null 為 no-op，不是清空，不需要解析）；
      // 陣列則逐筆解析 exercise_id 後才送出（後端為全量替換），比照離線分支已經在用的 resolveOnlineExerciseId。
      let updatePayload: UpdateWorkoutLogData = data
      if (data.sets) {
        const resolvedSets: CreateWorkoutSetData[] = []
        for (const set of data.sets) {
          const exerciseId = await resolveOnlineExerciseId(set.exercise_id)
          if (exerciseId == null) {
            ElMessage.error('找不到該動作，請重新挑選')
            return false
          }
          resolvedSets.push({ ...set, exercise_id: exerciseId })
        }
        updatePayload = { ...data, sets: resolvedSets }
      }

      // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態（M-003、M-014）
      const mutation = shouldUseLocalMirror.value
        ? await beginOnlineMutation(mirrorTable, await resolveSessionClientUuid(id, clientUuid))
        : null
      const response = await workoutLogAPI.update(id, updatePayload)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success('更新成功！🎉')
      if (shouldUseLocalMirror.value) {
        await applyOnlineResponse(mirrorTable, mutation, toMirrorRecord(response.data))
      }
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      if (isPwaStandalone.value && isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        const ok = await updateLocalDraft(id, data, clientUuid)
        if (ok) ElMessage.warning('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
        return ok
      }
      if (error instanceof CatalogSyncDisabledError) {
        ElMessage.warning(unsyncedExerciseMessage(error, '本次更新未送出'))
        return false
      }
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const deleteLog = async (id: number, identity?: string): Promise<boolean> => {
    const neverSynced = id < 0

    if (!workoutSync.shouldUseOnlinePath.value || neverSynced) {
      return confirmAndDelete(
        async () => {
          const clientUuid = await resolveSessionClientUuid(id, identity)
          if (!clientUuid) return false
          await workoutSync.deleteOffline(clientUuid)
          return true
        },
        {
          message: neverSynced
            ? '確定要刪除嗎？'
            : '確定要刪除嗎？（目前不會即時同步，將排入待同步刪除）',
          successMessage: neverSynced ? '已刪除' : '已排入待同步刪除',
        },
      )
    }

    return confirmAndDelete(
      async () => {
        const response = await workoutLogAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除嗎？',
        successMessage: '已刪除',
        afterSuccess: async () => {
          if (shouldUseLocalMirror.value) {
            const clientUuid = await resolveSessionClientUuid(id, identity)
            if (clientUuid) await removeRecord(clientUuid)
          }
          await fetchWorkoutLogs()
        },
        onError: async (err) => {
          if (isPwaStandalone.value && isServerUnreachable(err)) {
            serverAvailabilityStore.markServerUnavailable()
            const clientUuid = await resolveSessionClientUuid(id, identity)
            if (clientUuid) {
              await workoutSync.deleteOffline(clientUuid)
              ElMessage.warning('目前連不上伺服器，已排入待同步刪除')
              return
            }
          }
          showComposableApiErrorToast(err, '刪除失敗')
        },
      },
    )
  }

  const isSessionManagerOpen = ref(false)
  const isSubmitting = ref(false)
  const editingLog = ref<WorkoutLogItem | null>(null)
  const targetDate = ref('')
  const defaultTitle = ref('日常訓練')

  const startWorkout = (): void => {
    editingLog.value = null
    targetDate.value = todayTpeYmd()
    defaultTitle.value = '日常訓練'
    isSessionManagerOpen.value = true
  }

  const handleQuickCreate = (dateStr: string, title: string = '日常訓練'): void => {
    editingLog.value = null
    targetDate.value = dateStr
    defaultTitle.value = title
    isSessionManagerOpen.value = true
  }

  const openEditSession = (log: WorkoutLogItem): void => {
    editingLog.value = log
    isSessionManagerOpen.value = true
  }

  // Manager 是共用、持續掛載的：每次開啟／關閉都算一個新的「場次世代」。送出等待期間若世代變了
  // （使用者關閉並開了新場次），舊送出的結果不能關掉新場次的表單（M-006）
  let sessionGeneration = 0
  // 「新增」表單每次開啟對應一個穩定的 client_uuid：送出失敗後按重試仍是同一筆，成功或重新開啟才換新（L-083）
  let pendingCreateClientUuid: string | null = null
  // 內容改變後必須換新 uuid，否則後端按舊 uuid 去重會吃掉修改（FE-37）
  let pendingCreatePayloadKey: string | null = null
  watch(
    isSessionManagerOpen,
    () => {
      sessionGeneration += 1
      pendingCreateClientUuid = null
      pendingCreatePayloadKey = null
    },
    { flush: 'sync' }, // 同步計數：送出當下擷取的世代必須已包含剛剛的開啟動作
  )

  const handleSessionSubmit = async (data: CreateWorkoutLogData): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    const submittedGeneration = sessionGeneration
    try {
      let isSuccess = false
      if (editingLog.value) {
        isSuccess = await updateLog(editingLog.value.id, data, editingLog.value.client_uuid)
      } else {
        const payloadKey = JSON.stringify({ ...data, client_uuid: undefined })
        if (!pendingCreateClientUuid || payloadKey !== pendingCreatePayloadKey) {
          pendingCreateClientUuid = crypto.randomUUID()
          pendingCreatePayloadKey = payloadKey
        }
        isSuccess = await createLog({ ...data, client_uuid: pendingCreateClientUuid })
        if (isSuccess) {
          pendingCreateClientUuid = null
          pendingCreatePayloadKey = null
        }
      }

      if (!isSuccess) return
      if (submittedGeneration !== sessionGeneration) return

      isSessionManagerOpen.value = false
      editingLog.value = null
    } finally {
      isSubmitting.value = false
    }
  }

  const handleDateRangeUpdate = (newRange: { start: string; end: string }): void => {
    dateRange.value = newRange
    if (newRange.start && newRange.end) {
      void fetchWorkoutLogs()
    }
  }

  return {
    loading,
    logs,
    total,
    isRangeIncomplete,
    customListPage,
    customPagedLogs,
    viewMode,
    anchorDate,
    keyword,
    dateRange,
    fetchWorkoutLogs,
    navigateDate,
    createLog,
    updateLog,
    deleteLog,
    isSessionManagerOpen,
    isSubmitting,
    editingLog,
    targetDate,
    defaultTitle,
    startWorkout,
    handleQuickCreate,
    openEditSession,
    handleSessionSubmit,
    handleDateRangeUpdate,
    pendingCount: workoutSync.pendingCount,
    isSyncing: workoutSync.isSyncing,
    syncNow: workoutSync.syncNow,
  }
}
