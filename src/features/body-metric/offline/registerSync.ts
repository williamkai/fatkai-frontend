/**
 * 向 core/offline/syncOrchestrator.ts 註冊 Body Metric 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 */
import { registerModuleSync } from '@/core/offline/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { listPending } from './mirrorRepository'
import { SYNC_MODULE_KEY, syncFromServer } from './pullSync'
import { pushAllPendingBodyMetric } from './pushQueue'

registerModuleSync(SystemModuleCode.BODY_METRIC, {
  subs: [
    {
      metaKey: SYNC_MODULE_KEY,
      syncFromServer,
      listPending,
      runFullResync: () => syncFromServer({ forceFull: true }),
    },
  ],
  pushPending: pushAllPendingBodyMetric,
  requiresPwaStandalone: true,
})
