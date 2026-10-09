/**
 * 向 offline/sync/syncOrchestrator.ts 註冊 Food Library 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 */
import { registerModuleSync } from '@/offline/sync/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { listPending } from './mirrorRepository'
import { SYNC_MODULE_KEY, runFullResync, syncFromServer } from './pullSync'
import { pushAllPendingFood } from './pushQueue'
import { refreshReferenceMirror } from './referenceData'

registerModuleSync(SystemModuleCode.FOOD_LIB, {
  subs: [{ metaKey: SYNC_MODULE_KEY, syncFromServer, listPending, runFullResync }],
  pushPending: pushAllPendingFood,
  // 廠商／分類沒有游標，每次同步檢查都整份重抓；放在食物 pull 之後（見 syncOrchestrator）
  refreshReference: refreshReferenceMirror,
  requiresPwaStandalone: true,
})
