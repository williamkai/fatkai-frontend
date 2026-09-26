/**
 * 向 offline/sync/syncOrchestrator.ts 註冊 Workout Log 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 */
import { registerModuleSync } from '@/offline/sync/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { listPending } from './mirrorRepository'
import { SYNC_MODULE_KEY, syncFromServer } from './pullSync'
import { pushAllPendingWorkoutLogs } from './pushQueue'

registerModuleSync(SystemModuleCode.WORKOUT_LOG, {
  subs: [
    {
      metaKey: SYNC_MODULE_KEY,
      syncFromServer,
      listPending,
      runFullResync: () => syncFromServer({ forceFull: true }),
    },
  ],
  pushPending: pushAllPendingWorkoutLogs,
  requiresPwaStandalone: true,
})
