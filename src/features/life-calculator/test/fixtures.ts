import type { LifeCalculatorPerson, LifeGoal } from '../types'

export function createLifeCalculatorPerson(
  overrides: Partial<LifeCalculatorPerson> = {},
): LifeCalculatorPerson {
  return {
    id: 1,
    client_uuid: 'fixture-person-uuid-1',
    relation_label: '自己',
    birthday: '1990-01-01',
    gender: 'M',
    expected_age: null,
    updated_at: '2026-08-25T00:00:00Z',
    ...overrides,
  }
}

export function createLifeGoal(overrides: Partial<LifeGoal> = {}): LifeGoal {
  return {
    id: 1,
    client_uuid: 'fixture-goal-uuid-1',
    person_id: null,
    title: '學會彈鋼琴',
    target_date: null,
    status: 'not_started',
    note: null,
    target_quantity: null,
    current_quantity: null,
    quantity_unit: null,
    quantity_step: null,
    updated_at: '2026-08-25T00:00:00Z',
    ...overrides,
  }
}
