import { describe, expect, it } from 'vitest'

import { mealSession, mealSessionForm } from '../test/mealSessionFixtures'
import {
  emptyMealSessionForm,
  isMealSessionCutoffEarlier,
  mealSessionToForm,
  toMealSessionCreate,
  toMealSessionUpdate,
  validateMealSessionForm,
} from './mealSessionForm'

const now = Date.parse('2026-11-02T02:00:00Z')

describe('mealSessionForm', () => {
  it('台北日期與時間轉 UTC Z；截止可在供餐日前一天（H3）', () => {
    expect(mealSessionToForm(mealSession)).toEqual(mealSessionForm)
    const form = { ...mealSessionForm, cutoff_date: '2026-11-02' }
    expect(toMealSessionCreate(form)).toEqual({
      service_date: '2026-11-03',
      meal_type: 'lunch',
      order_cutoff_at: '2026-11-02T02:30:00.000Z',
      pickup_start_at: '2026-11-03T03:30:00.000Z',
      pickup_end_at: '2026-11-03T05:30:00.000Z',
    })
    expect(validateMealSessionForm(form, null, now)).toBeNull()
  })

  it('PATCH 只送變動欄位；改供餐日會一併更新兩個取餐時間（H6）', () => {
    expect(toMealSessionUpdate(mealSession, mealSessionForm)).toEqual({})
    expect(
      toMealSessionUpdate(mealSession, { ...mealSessionForm, pickup_end_time: '14:00' }),
    ).toEqual({ pickup_end_at: '2026-11-03T06:00:00.000Z' })
    expect(
      toMealSessionUpdate(mealSession, {
        ...mealSessionForm,
        service_date: '2026-11-04',
        meal_type: 'dinner',
      }),
    ).toEqual({
      service_date: '2026-11-04',
      meal_type: 'dinner',
      pickup_start_at: '2026-11-04T03:30:00.000Z',
      pickup_end_at: '2026-11-04T05:30:00.000Z',
    })
  })

  it('未動的秒與毫秒不會被截掉，也不會觸發截止已過檢查（H14）', () => {
    const original = { ...mealSession, order_cutoff_at: '2026-11-03T02:30:35.123Z' }
    expect(toMealSessionUpdate(original, mealSessionToForm(original))).toEqual({})
    expect(
      validateMealSessionForm(
        { ...mealSessionToForm(original), pickup_end_time: '14:00' },
        original,
        Date.parse('2026-11-04T00:00:00Z'),
      ),
    ).toBeNull()
  })

  it.each([
    [{ pickup_end_time: '11:00' }, '取餐結束時間必須晚於取餐開始時間'],
    [{ pickup_end_time: '11:30' }, '取餐結束時間必須晚於取餐開始時間'],
    [{ cutoff_time: '12:00' }, '收單截止不能晚於取餐開始時間'],
    [{ cutoff_date: '2026-11-02', cutoff_time: '10:00' }, '收單截止必須晚於現在'],
    [{ pickup_start_time: '23:00', pickup_end_time: '01:00' }, '取餐結束時間必須晚於取餐開始時間'],
  ])('同步擋下時間規則錯誤 %j（H4）', (patch, message) => {
    expect(validateMealSessionForm({ ...mealSessionForm, ...patch }, null, now)).toBe(message)
  })

  it('截止可等於取餐開始；截止等於現在則拒絕', () => {
    expect(
      validateMealSessionForm({ ...mealSessionForm, cutoff_time: '11:30' }, null, now),
    ).toBeNull()
    expect(
      validateMealSessionForm(mealSessionForm, null, Date.parse(mealSession.order_cutoff_at)),
    ).toBe('收單截止必須晚於現在')
  })

  it('只改取餐時間以完整合併內容驗證（H14）', () => {
    const afterCutoff = Date.parse('2026-11-03T03:00:00Z')
    expect(
      validateMealSessionForm(
        { ...mealSessionForm, pickup_end_time: '14:00' },
        mealSession,
        afterCutoff,
      ),
    ).toBeNull()
    expect(
      validateMealSessionForm(
        { ...mealSessionForm, cutoff_time: '10:45' },
        mealSession,
        afterCutoff,
      ),
    ).toBe('收單截止必須晚於現在')
    expect(
      validateMealSessionForm(
        { ...mealSessionForm, pickup_start_time: '10:00' },
        mealSession,
        afterCutoff,
      ),
    ).toBe('收單截止不能晚於取餐開始時間')
  })

  it('檢查未動欄位的取餐日期仍在供餐日當天', () => {
    expect(
      validateMealSessionForm(
        mealSessionForm,
        { ...mealSession, pickup_end_at: '2026-11-04T05:30:00Z' },
        now,
      ),
    ).toBe('取餐時間必須在供餐日當天（台北時間）')
  })

  it('空白、無效日期時間與超出範圍都不送出', () => {
    expect(validateMealSessionForm(emptyMealSessionForm(), null, now)).toBe('請完整填寫日期與時間')
    expect(
      validateMealSessionForm({ ...mealSessionForm, service_date: '2026-02-30' }, null, now),
    ).toBe('請輸入有效的日期與時間')
    expect(validateMealSessionForm({ ...mealSessionForm, cutoff_time: '24:00' }, null, now)).toBe(
      '請輸入有效的日期與時間',
    )
    expect(
      validateMealSessionForm({ ...mealSessionForm, service_date: '2101-01-01' }, null, now),
    ).toBe('供餐日需介於 2000-01-01～2100-12-31')
  })

  it('已發布／已收單提前截止才顯示提醒（H8）', () => {
    const earlier = { ...mealSessionForm, cutoff_time: '10:00' }
    expect(isMealSessionCutoffEarlier(earlier, { ...mealSession, status: 'published' })).toBe(true)
    expect(isMealSessionCutoffEarlier(earlier, { ...mealSession, status: 'closed' })).toBe(true)
    expect(
      isMealSessionCutoffEarlier(mealSessionForm, { ...mealSession, status: 'published' }),
    ).toBe(false)
    expect(isMealSessionCutoffEarlier(earlier, mealSession)).toBe(false)
    expect(
      isMealSessionCutoffEarlier(
        { ...earlier, cutoff_time: '' },
        { ...mealSession, status: 'published' },
      ),
    ).toBe(false)
  })
})
