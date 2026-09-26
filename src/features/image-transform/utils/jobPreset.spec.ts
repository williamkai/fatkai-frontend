import { describe, expect, it } from 'vitest'
import { createJob } from '../test/fixtures'
import { buildPresetQuery, getJobStyleLabel, parsePresetQuery } from './jobPreset'

describe('getJobStyleLabel', () => {
  it.each([
    ['一般 Job 顯示風格名稱', createJob(), '動畫風格'],
    ['試跑顯示「試跑」', createJob({ is_trial: true, style: null }), '試跑'],
    ['沒有風格的非試跑 Job 顯示未知風格', createJob({ style: null }), '未知風格'],
  ])('%s', (_, job, expected) => {
    expect(getJobStyleLabel(job)).toBe(expected)
  })
})

describe('buildPresetQuery / parsePresetQuery', () => {
  it('Job 的風格與參數可來回轉換（含 seed）', () => {
    const query = buildPresetQuery(createJob())
    expect(query).not.toBeNull()

    const preset = parsePresetQuery(query as Record<string, string>)
    expect(preset).toEqual({
      styleId: 1,
      params: { strength: 0.5, steps: 25, guidance_scale: 7.5, seed: 123456 },
    })
  })

  it.each([
    ['試跑', createJob({ is_trial: true, style: null })],
    ['舊資料沒有 params', createJob({ params: null })],
  ])('%s無法重現，回傳 null', (_, job) => {
    expect(buildPresetQuery(job)).toBeNull()
  })

  it('缺必要欄位或格式錯誤時忽略整組設定', () => {
    expect(parsePresetQuery({})).toBeNull()
    expect(
      parsePresetQuery({ style_id: 'abc', strength: '0.5', steps: '20', guidance_scale: '7' }),
    ).toBeNull()
  })

  it('seed 省略或非整數時視為留空', () => {
    const base = { style_id: '2', strength: '0.5', steps: '20', guidance_scale: '7' }
    expect(parsePresetQuery(base)?.params.seed).toBeNull()
    expect(parsePresetQuery({ ...base, seed: '1.5' })?.params.seed).toBeNull()
  })
})
