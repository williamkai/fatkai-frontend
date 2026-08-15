/**
 * 向 core/offline/syncOrchestrator.ts 註冊 Exercise Library 模組的同步進入點。由 routes.ts
 * 以 side-effect import 觸發，見該檔案開頭註解。
 */
import { registerModuleSync } from '@/core/offline/syncOrchestrator'
import { SystemModuleCode } from '@/core/types'
import { SYNC_MODULE_KEY, syncFromServer } from './pullSync'
import { pushAllPendingExercises } from './pushQueue'

registerModuleSync(SystemModuleCode.EXERCISE_LIB, {
  subs: [{ metaKey: SYNC_MODULE_KEY, syncFromServer }],
  pushPending: pushAllPendingExercises,
  requiresPwaStandalone: true,
})
