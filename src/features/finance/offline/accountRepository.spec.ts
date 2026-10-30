import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import {
  closeAccount,
  createAccount,
  getByClientUuid,
  listAccounts,
  listPendingClosures,
  nameExists,
  reactivateAccount,
  setBalance,
  updateAccount,
} from './accountRepository'
import type { OfflineAccountInput } from './types'

const INPUT: OfflineAccountInput = {
  name: '日常帳戶',
  accountType: 'bank',
  accountNature: 'asset',
  currency: 'TWD',
  initialBalance: 1000,
  note: null,
  creditCardSettings: null,
}

describe('accountRepository', () => {
  beforeEach(async () => {
    await offlineDb.financeAccountMirror.clear()
  })

  describe('createAccount', () => {
    it('建立時 syncStatus 標成 pending_create，currentBalance 帶入 initialBalance', async () => {
      const record = await createAccount(INPUT)

      expect(record.syncStatus).toBe('pending_create')
      expect(record.serverId).toBeNull()
      expect(record.currentBalance).toBe(1000)
      expect(record.isClosed).toBe(false)
      expect(await offlineDb.financeAccountMirror.get(record.clientUuid)).toEqual(record)
    })
  })

  describe('updateAccount', () => {
    it('尚未同步過（serverId 為 null）編輯後維持 pending_create', async () => {
      const created = await createAccount(INPUT)

      const updated = await updateAccount(created.clientUuid, { name: '改名帳戶' })

      expect(updated?.name).toBe('改名帳戶')
      expect(updated?.syncStatus).toBe('pending_create')
    })

    it('已經同步過（有 serverId）編輯後標成 pending_update', async () => {
      const created = await createAccount(INPUT)
      await offlineDb.financeAccountMirror.update(created.clientUuid, {
        serverId: 9,
        syncStatus: 'synced',
      })

      const updated = await updateAccount(created.clientUuid, { note: '備註' })

      expect(updated?.note).toBe('備註')
      expect(updated?.syncStatus).toBe('pending_update')
    })

    it('找不到 clientUuid 回傳 null', async () => {
      expect(await updateAccount('missing', { name: 'x' })).toBeNull()
    })
  })

  describe('closeAccount / reactivateAccount', () => {
    it('close 未同步過的帳戶維持 pending_create，isClosed 改為 true', async () => {
      const created = await createAccount(INPUT)

      await closeAccount(created.clientUuid)

      const stored = await getByClientUuid(created.clientUuid)
      expect(stored?.isClosed).toBe(true)
      expect(stored?.syncStatus).toBe('pending_create')
    })

    it('close 已同步過的帳戶標成 pending_update', async () => {
      const created = await createAccount(INPUT)
      await offlineDb.financeAccountMirror.update(created.clientUuid, {
        serverId: 9,
        syncStatus: 'synced',
      })

      await closeAccount(created.clientUuid)

      expect((await getByClientUuid(created.clientUuid))?.syncStatus).toBe('pending_update')
    })

    it('reactivate 已同步過的帳戶標成 pending_update，isClosed 改回 false', async () => {
      const created = await createAccount(INPUT)
      await offlineDb.financeAccountMirror.update(created.clientUuid, {
        serverId: 9,
        syncStatus: 'synced',
        isClosed: true,
      })

      await reactivateAccount(created.clientUuid)

      const stored = await getByClientUuid(created.clientUuid)
      expect(stored?.isClosed).toBe(false)
      expect(stored?.syncStatus).toBe('pending_update')
    })

    it('找不到 clientUuid 時安靜跳過，不拋例外', async () => {
      await expect(closeAccount('missing')).resolves.toBeUndefined()
      await expect(reactivateAccount('missing')).resolves.toBeUndefined()
    })
  })

  it('待封存清單只包含有 serverId 且未 blocked 的封存動作，保留零 id 的判斷語意', async () => {
    const account = await createAccount(INPUT)
    await offlineDb.financeAccountMirror.bulkPut([
      {
        ...account,
        clientUuid: 'ready',
        serverId: 9,
        syncStatus: 'pending_update',
        pendingClosedAction: 'close',
      },
      { ...account, clientUuid: 'zero', serverId: 0, pendingClosedAction: 'close' },
      { ...account, clientUuid: 'unsynced', pendingClosedAction: 'close' },
      {
        ...account,
        clientUuid: 'blocked',
        serverId: 10,
        syncStatus: 'blocked',
        pendingClosedAction: 'close',
      },
      { ...account, clientUuid: 'reactivate', serverId: 11, pendingClosedAction: 'reactivate' },
    ])

    const pending = await listPendingClosures()

    expect(pending.map((record) => record.clientUuid).sort()).toEqual(['ready', 'zero'])
    expect(
      pending.map((record) => record.serverId).sort((a: number, b: number): number => a - b),
    ).toEqual([0, 9])
  })

  describe('setBalance', () => {
    it('只更新 currentBalance，不動 syncStatus', async () => {
      const created = await createAccount(INPUT)
      await offlineDb.financeAccountMirror.update(created.clientUuid, {
        serverId: 9,
        syncStatus: 'synced',
      })

      await setBalance(created.clientUuid, 500)

      const stored = await getByClientUuid(created.clientUuid)
      expect(stored?.currentBalance).toBe(500)
      expect(stored?.syncStatus).toBe('synced')
    })
  })

  describe('nameExists', () => {
    it('同名（排除自己）回傳 true，否則 false', async () => {
      const created = await createAccount(INPUT)

      expect(await nameExists('日常帳戶')).toBe(true)
      expect(await nameExists('日常帳戶', created.clientUuid)).toBe(false)
      expect(await nameExists('不存在的名稱')).toBe(false)
    })

    it('已封存帳戶的名稱可以重複使用（比照後端 name_exists 只看未封存帳戶）', async () => {
      const created = await createAccount(INPUT)
      await closeAccount(created.clientUuid)

      expect(await nameExists('日常帳戶')).toBe(false)
    })
  })

  describe('listAccounts', () => {
    it('列出所有帳戶', async () => {
      await createAccount(INPUT)
      await createAccount({ ...INPUT, name: '第二個帳戶' })

      expect(await listAccounts()).toHaveLength(2)
    })
  })
})
