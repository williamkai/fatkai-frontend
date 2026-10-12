import { describe, expect, it } from 'vitest'
import type { AccountItem, GoalItem } from '../types'
import {
  buildBindableGoalAccountOptions,
  buildBookableAccountOptions,
  getOccupiedGoalAccountIds,
  sumFamilyBalancesByNature,
} from './accountHierarchy'

function createAccount(overrides: Partial<AccountItem> = {}): AccountItem {
  return {
    id: 1,
    client_uuid: 'fixture-account-uuid-1',
    name: '現金帳戶',
    account_type: 'cash',
    account_nature: 'asset',
    currency: 'TWD',
    initial_balance: 0,
    current_balance: 0,
    note: null,
    credit_card_settings: null,
    parent_id: null,
    is_leaf: true,
    is_bookable: true,
    children_balance_sum: 0,
    family_balance: 0,
    children: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function createGoal(overrides: Partial<GoalItem> = {}): GoalItem {
  return {
    id: 1,
    client_uuid: 'fixture-goal-uuid-1',
    name: '緊急預備金',
    target_amount: 100000,
    current_amount: 0,
    linked_account_id: 1,
    linked_account: {
      id: 1,
      name: '現金帳戶',
      account_type: 'cash',
      currency: 'TWD',
    },
    target_date: null,
    status: 'active',
    note: null,
    progress_percentage: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('accountHierarchy', () => {
  it('加總小數餘額後維持兩位金額精度', () => {
    const accounts = [
      createAccount({ family_balance: 0.1 }),
      createAccount({ id: 2, family_balance: 0.2 }),
    ]
    expect(sumFamilyBalancesByNature(accounts, 'asset')).toBe(0.3)
  })

  it('記帳下拉保留可記帳的父帳與子帳，排除關閉帳戶', () => {
    const accounts = [
      createAccount({ id: 1, name: '台新銀行', is_leaf: false }),
      createAccount({ id: 2, name: '日常帳戶', parent_id: 1 }),
      createAccount({ id: 3, name: '已關閉帳戶', is_bookable: false }),
    ]

    expect(buildBookableAccountOptions(accounts)).toEqual([
      { id: 1, label: '台新銀行（含子帳） (TWD)', currency: 'TWD' },
      { id: 2, label: '台新銀行 › 日常帳戶 (TWD)', currency: 'TWD' },
    ])
  })

  it('目標帳戶下拉只顯示可記帳的葉子帳戶', () => {
    const accounts = [
      createAccount({ id: 1, name: '父帳', is_leaf: false }),
      createAccount({ id: 2, name: '子帳', parent_id: 1 }),
      createAccount({ id: 3, name: '已關閉葉子帳', is_bookable: false }),
    ]

    expect(buildBindableGoalAccountOptions(accounts, new Set())).toEqual([
      { id: 2, label: '父帳 › 子帳 (TWD)', currency: 'TWD' },
    ])
  })

  it('進行中與已完成目標會占用帳戶，封存目標不會', () => {
    const goals = [
      createGoal({ id: 1, linked_account_id: 10, status: 'active' }),
      createGoal({ id: 2, linked_account_id: 20, status: 'completed' }),
      createGoal({ id: 3, linked_account_id: 30, status: 'archived' }),
    ]

    expect(getOccupiedGoalAccountIds(goals)).toEqual(new Set([10, 20]))
  })

  it('編輯目標時排除目標自身占用的帳戶', () => {
    const goals = [
      createGoal({ id: 1, linked_account_id: 10 }),
      createGoal({ id: 2, linked_account_id: 20 }),
    ]

    expect(getOccupiedGoalAccountIds(goals, 1)).toEqual(new Set([20]))
  })

  it('淨資產只加總頂層帳戶的 family balance，避免子帳重複計算', () => {
    const accounts = [
      createAccount({ id: 1, name: '銀行帳', family_balance: 1500 }),
      createAccount({ id: 2, name: '子帳', parent_id: 1, family_balance: 500 }),
      createAccount({ id: 3, name: '信用卡', account_nature: 'liability', family_balance: 300 }),
    ]

    expect(sumFamilyBalancesByNature(accounts, 'asset')).toBe(1500)
    expect(sumFamilyBalancesByNature(accounts, 'liability')).toBe(300)
  })
})
