import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resolveServerIdByClientUuid } from './resolveServerIdByClientUuid'

interface RecordWithServerId {
  clientUuid: string
  serverId: number | null
}

const draft: RecordWithServerId = { clientUuid: 'draft-1', serverId: null }
const getByClientUuid = vi.fn<(clientUuid: string) => Promise<RecordWithServerId | undefined>>()
const pushDraft = vi.fn<(record: RecordWithServerId) => Promise<'ok' | 'skip' | 'network-down'>>()

describe('resolveServerIdByClientUuid', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('查無紀錄回傳 null，已有 serverId 則直接回傳，兩者都不推送', async () => {
    getByClientUuid.mockResolvedValueOnce(undefined).mockResolvedValueOnce({
      clientUuid: 'synced-1',
      serverId: 42,
    })

    expect(await resolveServerIdByClientUuid('missing', getByClientUuid, pushDraft)).toBeNull()
    expect(await resolveServerIdByClientUuid('synced-1', getByClientUuid, pushDraft)).toBe(42)
    expect(getByClientUuid.mock.calls).toEqual([['missing'], ['synced-1']])
    expect(pushDraft).not.toHaveBeenCalled()
  })

  it('推送 skip 或 network-down 時回傳 null，不再重新查詢', async () => {
    for (const outcome of ['skip', 'network-down'] as const) {
      getByClientUuid.mockReset().mockResolvedValue(draft)
      pushDraft.mockReset().mockResolvedValue(outcome)

      expect(
        await resolveServerIdByClientUuid(draft.clientUuid, getByClientUuid, pushDraft),
      ).toBeNull()
      expect(getByClientUuid).toHaveBeenCalledExactlyOnceWith(draft.clientUuid)
      expect(pushDraft).toHaveBeenCalledExactlyOnceWith(draft)
    }
  })

  it('推送成功後重新查詢取得 serverId；紀錄已消失或仍未取得 id 時回傳 null', async () => {
    const cases: { updated: RecordWithServerId | undefined; expected: number | null }[] = [
      { updated: { ...draft, serverId: 88 }, expected: 88 },
      { updated: undefined, expected: null },
      { updated: { ...draft }, expected: null },
    ]

    for (const { updated, expected } of cases) {
      getByClientUuid.mockReset().mockResolvedValueOnce(draft).mockResolvedValueOnce(updated)
      pushDraft.mockReset().mockResolvedValue('ok')

      expect(await resolveServerIdByClientUuid(draft.clientUuid, getByClientUuid, pushDraft)).toBe(
        expected,
      )
      expect(getByClientUuid.mock.calls).toEqual([[draft.clientUuid], [draft.clientUuid]])
      expect(pushDraft).toHaveBeenCalledExactlyOnceWith(draft)
      expect(pushDraft.mock.invocationCallOrder[0]).toBeGreaterThan(
        getByClientUuid.mock.invocationCallOrder[0]!,
      )
      expect(getByClientUuid.mock.invocationCallOrder[1]).toBeGreaterThan(
        pushDraft.mock.invocationCallOrder[0]!,
      )
    }
  })
})
