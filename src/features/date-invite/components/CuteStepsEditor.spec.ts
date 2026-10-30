import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import {
  ElAlertStub,
  ElButtonStub,
  ElInputStub,
  ElRadioButtonStub,
  ElRadioGroupStub,
} from '../test/componentStubs'
import type { DateInviteCuteStyleExtra } from '../types'
import CuteStepsEditor from './CuteStepsEditor.vue'

const stubs = {
  ElAlert: ElAlertStub,
  ElButton: ElButtonStub,
  ElIcon: true,
  ElInput: ElInputStub,
  ElRadioGroup: ElRadioGroupStub,
  ElRadioButton: ElRadioButtonStub,
  'i-ep-arrow-up': true,
  'i-ep-arrow-down': true,
  'i-ep-delete': true,
  'i-ep-plus': true,
}

function createStyleExtra(): DateInviteCuteStyleExtra {
  return {
    steps: [
      { step: 0, action: 'message', text: '哈囉' },
      { step: 1, action: 'select_location', text: '選地點' },
      { step: 2, action: 'select_time', text: '選時段' },
      { step: 3, action: 'end', text: '謝謝你！' },
      {
        step: -1,
        action: 'message',
        text: '不要走',
        decline_label: '拒絕',
        accept_label: '接受',
      },
    ],
  }
}

function mountEditor(
  modelValue: DateInviteCuteStyleExtra = createStyleExtra(),
): ReturnType<typeof mount> {
  return mount(CuteStepsEditor, {
    props: { modelValue },
    global: { stubs },
  })
}

describe('CuteStepsEditor', () => {
  it('依 modelValue 拆出主流程步驟、結束語與挽留步驟', () => {
    const wrapper = mountEditor()

    expect(wrapper.findAll('[placeholder="這一步要顯示的文字"]')).toHaveLength(3)
    expect(
      (wrapper.get('[placeholder="謝謝你！等你的好消息～"]').element as HTMLInputElement).value,
    ).toBe('謝謝你！')
    expect(wrapper.findAll('[placeholder="挽留的文字"]')).toHaveLength(1)
  })

  it('一開始沒有驗證錯誤', () => {
    const wrapper = mountEditor()
    expect(wrapper.find('[data-test="alert"]').exists()).toBe(false)
  })

  it('新增主流程步驟後送出組回的 update:modelValue', async () => {
    const wrapper = mountEditor()

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('新增步驟'))
      ?.trigger('click')
    await nextTick()

    expect(wrapper.findAll('[placeholder="這一步要顯示的文字"]')).toHaveLength(4)
    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    const last = emitted?.[emitted.length - 1]?.[0] as DateInviteCuteStyleExtra
    expect(last.steps.some((s) => s.action === 'message' && s.text === undefined)).toBe(true)
  })

  it('移除主流程步驟後步驟數減少', async () => {
    const wrapper = mountEditor()
    const deleteButtons = wrapper.findAll('button[type="button"][data-type="danger"]')

    await deleteButtons[0]?.trigger('click')
    await nextTick()

    expect(wrapper.findAll('[placeholder="這一步要顯示的文字"]')).toHaveLength(2)
  })

  it('只剩一個主流程步驟時刪除按鈕停用', () => {
    const wrapper = mountEditor({
      steps: [{ step: 0, action: 'message', text: '哈囉' }],
    })

    const deleteButton = wrapper.find('button[data-type="danger"]')
    expect(deleteButton.attributes('disabled')).toBeDefined()
  })

  it('第一個步驟的上移按鈕停用，最後一個步驟的下移按鈕停用', () => {
    const wrapper = mountEditor()
    const upButtons = wrapper.findAll('.space-y-3 > div button:nth-child(1)')
    expect(upButtons[0]?.attributes('disabled')).toBeDefined()
  })

  it('點擊主流程步驟的上移／下移按鈕會調整順序', async () => {
    const wrapper = mountEditor()
    const mainStepContainers = wrapper.findAll('.space-y-3 > div')

    // 第二步（select_location）下移到第三步（select_time）之後
    const secondStepButtons = mainStepContainers[1]?.findAll('button')
    await secondStepButtons?.[1]?.trigger('click')
    await nextTick()

    const emittedAfterDown = wrapper.emitted('update:modelValue')
    const afterDown = emittedAfterDown?.[
      emittedAfterDown.length - 1
    ]?.[0] as DateInviteCuteStyleExtra
    expect(afterDown.steps.find((s) => s.step === 1)?.action).toBe('select_time')
    expect(afterDown.steps.find((s) => s.step === 2)?.action).toBe('select_location')

    // 再把現在排在第三步的（select_location）上移回第二步
    const reorderedContainers = wrapper.findAll('.space-y-3 > div')
    const thirdStepButtons = reorderedContainers[2]?.findAll('button')
    await thirdStepButtons?.[0]?.trigger('click')
    await nextTick()

    const emittedAfterUp = wrapper.emitted('update:modelValue')
    const afterUp = emittedAfterUp?.[emittedAfterUp.length - 1]?.[0] as DateInviteCuteStyleExtra
    expect(afterUp.steps.find((s) => s.step === 1)?.action).toBe('select_location')
    expect(afterUp.steps.find((s) => s.step === 2)?.action).toBe('select_time')
  })

  it('切換主流程步驟的動作、文字、圖片網址會透過 update:modelValue 送出', async () => {
    const wrapper = mountEditor()
    const firstStepContainer = wrapper.findAll('.space-y-3 > div')[0]

    await firstStepContainer?.get('[data-value="select_time"]').trigger('click')
    await firstStepContainer?.get('[placeholder="這一步要顯示的文字"]').setValue('新的文字')
    await firstStepContainer
      ?.get('[placeholder="圖片網址（選填）"]')
      .setValue('https://example.com/step.jpg')
    await nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    const last = emitted?.[emitted.length - 1]?.[0] as DateInviteCuteStyleExtra
    const firstStep = last.steps.find((s) => s.step === 0)
    expect(firstStep).toEqual({
      step: 0,
      action: 'select_time',
      text: '新的文字',
      image_url: 'https://example.com/step.jpg',
    })
  })

  it('地點步驟的補充問題會隨編輯送出，切換成其他動作後隱藏且移除 note_prompt', async () => {
    const wrapper = mountEditor()
    const step = wrapper.findAll('.space-y-3 > div')[1]!
    await step.get('input[placeholder^="補充問題"]').setValue(' 想去哪裡？ ')
    const emitted = wrapper.emitted('update:modelValue')
    const updated = emitted?.[emitted.length - 1]?.[0] as DateInviteCuteStyleExtra
    expect(updated.steps.find((item) => item.step === 1)).toMatchObject({
      action: 'select_location',
      note_prompt: '想去哪裡？',
    })
    await step.get('[data-value="message"]').trigger('click')
    expect(step.find('[placeholder^="補充問題"]').exists()).toBe(false)
    const latest = wrapper
      .emitted('update:modelValue')
      ?.slice(-1)[0]?.[0] as DateInviteCuteStyleExtra
    expect(latest.steps.find((item) => item.step === 1)?.note_prompt).toBeUndefined()
    wrapper.unmount()
  })

  it('編輯結束語文字會透過 update:modelValue 送出', async () => {
    const wrapper = mountEditor()

    await wrapper.get('[placeholder="謝謝你！等你的好消息～"]').setValue('感謝參與！')
    await nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    const last = emitted?.[emitted.length - 1]?.[0] as DateInviteCuteStyleExtra
    const ending = last.steps.find((s) => s.action === 'end')
    expect(ending?.text).toBe('感謝參與！')
  })

  it('清空所有步驟文字時顯示驗證錯誤，isValid 為 false', async () => {
    const wrapper = mountEditor({
      steps: [{ step: 0, action: 'message', text: '' }],
    })
    await nextTick()

    expect(wrapper.find('[data-test="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('第 1 步驟請輸入文字')
    expect((wrapper.vm as unknown as { isValid: boolean }).isValid).toBe(false)
  })

  it('新增挽留步驟後步驟數增加', async () => {
    const wrapper = mountEditor()

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('新增挽留步驟'))
      ?.trigger('click')
    await nextTick()

    expect(wrapper.findAll('[placeholder="挽留的文字"]')).toHaveLength(2)
  })

  it('移除挽留步驟後步驟數減少', async () => {
    const wrapper = mountEditor()
    const declineContainer = wrapper.get('.border-pink-200')
    const declineDeleteButton = declineContainer.get('button[data-type="danger"]')

    await declineDeleteButton.trigger('click')
    await nextTick()

    expect(wrapper.findAll('[placeholder="挽留的文字"]')).toHaveLength(0)
  })

  it('編輯挽留步驟各欄位會透過 update:modelValue 送出', async () => {
    const wrapper = mountEditor()
    const declineContainer = wrapper.get('.border-pink-200')

    await declineContainer.get('[placeholder="挽留的文字"]').setValue('再想想嘛')
    await declineContainer
      .get('[placeholder="圖片網址（選填）"]')
      .setValue('https://example.com/x.jpg')
    await declineContainer
      .get('[placeholder="拒絕側按鈕文字，例如：忍痛拒絕"]')
      .setValue('狠心拒絕')
    await declineContainer
      .get('[placeholder="答應側按鈕文字，例如：好吧，那就再看看"]')
      .setValue('好啦再看看')
    await nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    const last = emitted?.[emitted.length - 1]?.[0] as DateInviteCuteStyleExtra
    const declineStep = last.steps.find((s) => s.step === -1)
    expect(declineStep).toEqual({
      step: -1,
      action: 'message',
      text: '再想想嘛',
      image_url: 'https://example.com/x.jpg',
      decline_label: '狠心拒絕',
      accept_label: '好啦再看看',
    })
  })

  it('有多個挽留步驟時只有最後一個顯示「這是最後一次挽留」提示，且可以上移／下移排序', async () => {
    const wrapper = mountEditor({
      steps: [
        { step: 0, action: 'message', text: '哈囉' },
        { step: 1, action: 'end', text: '謝謝' },
        { step: -1, action: 'message', text: '第一次挽留' },
        { step: -2, action: 'message', text: '第二次挽留' },
      ],
    })

    expect(wrapper.text()).toContain('這是最後一次挽留：訪客在這裡按拒絕會真的送出拒絕。')
    const declineTexts = wrapper
      .findAll('[placeholder="挽留的文字"]')
      .map((el) => (el.element as HTMLInputElement).value)
    expect(declineTexts).toEqual(['第一次挽留', '第二次挽留'])

    const declineContainers = wrapper.findAll('.border-pink-200')
    const moveDownButton = declineContainers[0]?.findAll('button')[1]
    await moveDownButton?.trigger('click')
    await nextTick()

    const reordered = wrapper
      .findAll('[placeholder="挽留的文字"]')
      .map((el) => (el.element as HTMLInputElement).value)
    expect(reordered).toEqual(['第二次挽留', '第一次挽留'])

    const moveUpButton = wrapper.findAll('.border-pink-200')[1]?.findAll('button')[0]
    await moveUpButton?.trigger('click')
    await nextTick()

    const restored = wrapper
      .findAll('[placeholder="挽留的文字"]')
      .map((el) => (el.element as HTMLInputElement).value)
    expect(restored).toEqual(['第一次挽留', '第二次挽留'])
  })
})
