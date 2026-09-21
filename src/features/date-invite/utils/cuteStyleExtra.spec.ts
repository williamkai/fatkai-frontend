import { describe, expect, it } from 'vitest'
import type { DateInviteCuteStep, DateInviteCuteStyleExtra, DateInviteStyleExtra } from '../types'
import {
  buildCuteStyleExtra,
  findCuteStep,
  hasCuteStep,
  mainCuteSteps,
  parseCuteStyleExtra,
  splitCuteStyleExtra,
  validateCuteStepsEditor,
} from './cuteStyleExtra'

function step(
  overrides: Partial<DateInviteCuteStep> & Pick<DateInviteCuteStep, 'step' | 'action'>,
): DateInviteCuteStep {
  return { ...overrides }
}

describe('parseCuteStyleExtra', () => {
  it('合法資料回傳 steps', () => {
    const extra: DateInviteStyleExtra = {
      steps: [step({ step: 0, action: 'message', text: 'hi' }), step({ step: 1, action: 'end' })],
    }
    expect(parseCuteStyleExtra(extra)).toEqual({ steps: extra.steps })
  })

  it('extra 為 null 回傳 null', () => {
    expect(parseCuteStyleExtra(null)).toBeNull()
  })

  it('steps 不是陣列回傳 null', () => {
    expect(parseCuteStyleExtra({ steps: 'not-array' })).toBeNull()
  })

  it('steps 是空陣列回傳 null', () => {
    expect(parseCuteStyleExtra({ steps: [] })).toBeNull()
  })

  it('缺少 step 0 回傳 null', () => {
    const extra: DateInviteStyleExtra = { steps: [step({ step: 1, action: 'end' })] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('重複 step 編號回傳 null', () => {
    const extra: DateInviteStyleExtra = {
      steps: [step({ step: 0, action: 'message' }), step({ step: 0, action: 'end' })],
    }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('step 不是整數回傳 null', () => {
    const extra = { steps: [{ step: 0.5, action: 'message' }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('action 不是合法值回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'unknown' }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('text 型別錯誤回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'message', text: 123 }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('image_url 型別錯誤回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'message', image_url: 123 }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('decline_label 型別錯誤回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'message', decline_label: 123 }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('accept_label 型別錯誤回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'message', accept_label: 123 }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('is_final_decline 型別錯誤回傳 null', () => {
    const extra = { steps: [{ step: 0, action: 'message', is_final_decline: 'yes' }] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })

  it('陣列元素不是物件回傳 null', () => {
    const extra = { steps: [null] }
    expect(parseCuteStyleExtra(extra)).toBeNull()
  })
})

describe('findCuteStep / hasCuteStep', () => {
  const steps: DateInviteCuteStep[] = [
    step({ step: 0, action: 'message' }),
    step({ step: -1, action: 'message' }),
  ]

  it('findCuteStep 找得到對應 step', () => {
    expect(findCuteStep(steps, -1)).toBe(steps[1])
  })

  it('findCuteStep 找不到回傳 null', () => {
    expect(findCuteStep(steps, 99)).toBeNull()
  })

  it('hasCuteStep 找得到回傳 true', () => {
    expect(hasCuteStep(steps, 0)).toBe(true)
  })

  it('hasCuteStep 找不到回傳 false', () => {
    expect(hasCuteStep(steps, 99)).toBe(false)
  })
})

describe('mainCuteSteps', () => {
  it('過濾負數 step 並依 step 排序', () => {
    const steps: DateInviteCuteStep[] = [
      step({ step: 2, action: 'end' }),
      step({ step: -1, action: 'message' }),
      step({ step: 0, action: 'message' }),
      step({ step: 1, action: 'select_time' }),
    ]
    expect(mainCuteSteps(steps).map((s) => s.step)).toEqual([0, 1, 2])
  })
})

describe('splitCuteStyleExtra', () => {
  it('最後一步是 end 時拆出 mainSteps／endingText／declineSteps', () => {
    const extra: DateInviteCuteStyleExtra = {
      steps: [
        step({ step: 0, action: 'message', text: 'hi' }),
        step({
          step: -1,
          action: 'message',
          text: '不要走',
          decline_label: '拒絕',
          accept_label: '接受',
        }),
        step({ step: 1, action: 'select_location', text: '選地點' }),
        step({ step: 2, action: 'end', text: '謝謝' }),
      ],
    }

    const result = splitCuteStyleExtra(extra)

    expect(result.mainSteps).toEqual([
      { action: 'message', text: 'hi', imageUrl: '', notePrompt: '' },
      { action: 'select_location', text: '選地點', imageUrl: '', notePrompt: '' },
    ])
    expect(result.endingText).toBe('謝謝')
    expect(result.declineSteps).toEqual([
      { text: '不要走', imageUrl: '', declineLabel: '拒絕', acceptLabel: '接受' },
    ])
  })

  it('最後一步不是 end 時 endingText 為空字串且不排除該步驟', () => {
    const extra: DateInviteCuteStyleExtra = {
      steps: [step({ step: 0, action: 'select_time', text: 'hi' })],
    }

    const result = splitCuteStyleExtra(extra)

    expect(result.mainSteps).toEqual([
      { action: 'select_time', text: 'hi', imageUrl: '', notePrompt: '' },
    ])
    expect(result.endingText).toBe('')
    expect(result.declineSteps).toEqual([])
  })

  it('多個挽留分支依 step 由 -1 到更負排序', () => {
    const extra: DateInviteCuteStyleExtra = {
      steps: [
        step({ step: 0, action: 'message' }),
        step({ step: -2, action: 'message', text: 'second' }),
        step({ step: -1, action: 'message', text: 'first' }),
        step({ step: 1, action: 'end' }),
      ],
    }

    const result = splitCuteStyleExtra(extra)

    expect(result.declineSteps.map((s) => s.text)).toEqual(['first', 'second'])
  })
})

describe('buildCuteStyleExtra', () => {
  it('組回 steps，含 end 步驟與挽留分支，空字串轉為 undefined', () => {
    const result = buildCuteStyleExtra(
      [{ action: 'message', text: 'hi', imageUrl: '', notePrompt: '' }],
      '  謝謝  ',
      [{ text: '不要走', imageUrl: '', declineLabel: '拒絕', acceptLabel: '接受' }],
    )

    expect(result.steps).toEqual([
      { step: 0, action: 'message', text: 'hi', image_url: undefined },
      { step: 1, action: 'end', text: '謝謝' },
      {
        step: -1,
        action: 'message',
        text: '不要走',
        image_url: undefined,
        decline_label: '拒絕',
        accept_label: '接受',
      },
    ])
  })

  it('沒有 mainSteps 時只產生一個 end 步驟', () => {
    const result = buildCuteStyleExtra([], '', [])
    expect(result.steps).toEqual([{ step: 0, action: 'end', text: undefined }])
  })
})

describe('validateCuteStepsEditor', () => {
  it('全部合法時回傳空陣列', () => {
    const errors = validateCuteStepsEditor(
      [
        { action: 'select_location', text: '選地點', imageUrl: '', notePrompt: '' },
        { action: 'select_time', text: '選時段', imageUrl: '', notePrompt: '' },
      ],
      '結束語',
    )
    expect(errors).toEqual([])
  })

  it('mainSteps 為空時提示至少要有一個步驟', () => {
    expect(validateCuteStepsEditor([], '結束語')).toContain('至少要有一個步驟')
  })

  it('某步驟文字為空時提示對應步驟編號', () => {
    const errors = validateCuteStepsEditor(
      [{ action: 'message', text: '  ', imageUrl: '', notePrompt: '' }],
      '結束語',
    )
    expect(errors).toContain('第 1 步驟請輸入文字')
  })

  it('缺少 select_location 步驟時提示', () => {
    const errors = validateCuteStepsEditor(
      [{ action: 'select_time', text: 'a', imageUrl: '', notePrompt: '' }],
      '結束語',
    )
    expect(errors).toContain('流程裡要有一個「選地點」步驟，訪客才能選地點')
  })

  it('缺少 select_time 步驟時提示', () => {
    const errors = validateCuteStepsEditor(
      [{ action: 'select_location', text: 'a', imageUrl: '', notePrompt: '' }],
      '結束語',
    )
    expect(errors).toContain('流程裡要有一個「選時段」步驟，訪客才能選時段')
  })

  it('結束語為空時提示', () => {
    const errors = validateCuteStepsEditor(
      [
        { action: 'select_location', text: 'a', imageUrl: '', notePrompt: '' },
        { action: 'select_time', text: 'b', imageUrl: '', notePrompt: '' },
      ],
      '  ',
    )
    expect(errors).toContain('請輸入結束語')
  })
})
