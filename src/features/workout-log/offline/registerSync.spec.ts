import { describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { ModuleSyncEntry } from '@/offline/sync/syncOrchestrator'

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  pull: vi.fn(),
  push: vi.fn(),
  pending: vi.fn(),
}))
vi.mock('@/offline/sync/syncOrchestrator', () => ({ registerModuleSync: mocks.register }))
vi.mock('./mirrorRepository', () => ({ listPending: mocks.pending }))
vi.mock('./pullSync', () => ({ SYNC_MODULE_KEY: 'workoutLog', syncFromServer: mocks.pull }))
vi.mock('./pushQueue', () => ({ pushAllPendingWorkoutLogs: mocks.push }))
import './registerSync'

describe('workout-log registerSync', () => {
  it('註冊正確模組、游標與完整重拉委派', async () => {
    expect(mocks.register).toHaveBeenCalledOnce()
    const [code, entry] = mocks.register.mock.calls[0]! as [SystemModuleCode, ModuleSyncEntry]
    expect(code).toBe(SystemModuleCode.WORKOUT_LOG)
    expect(entry.requiresPwaStandalone).toBe(true)
    expect(entry.pushPending).toBe(mocks.push)
    expect(entry.subs).toHaveLength(1)
    const sub = entry.subs[0]!
    expect(sub.metaKey).toBe('workoutLog')
    expect(sub.listPending).toBe(mocks.pending)
    expect(sub.syncFromServer).toBe(mocks.pull)
    await sub.runFullResync()
    expect(mocks.pull).toHaveBeenCalledWith({ forceFull: true })
  })
})
