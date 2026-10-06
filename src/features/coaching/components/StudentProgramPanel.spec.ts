import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyEditableContent } from '../utils/trainingContent'
import type { EditableContent } from '../types'
import StudentProgramPanel from './StudentProgramPanel.vue'

const mocks = vi.hoisted(() => ({
  setDayContent: vi.fn(),
  loadTemplateContent: vi.fn(),
}))

vi.mock('../composables/useStudentProgram', () => ({
  WEEKDAYS: [1, 2, 3, 4, 5, 6, 7],
  useStudentProgram: () => ({
    program: { value: null },
    days: reactive<Record<number, EditableContent>>(
      Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((day) => [day, emptyEditableContent()])),
    ),
    isLoading: { value: false },
    isSaving: { value: false },
    loadFailed: { value: false },
    isDirty: { value: false },
    fetchProgram: vi.fn(),
    setDayContent: mocks.setDayContent,
    save: vi.fn(),
    removeProgram: vi.fn(),
  }),
}))
vi.mock('../composables/useTemplateContentLoader', () => ({
  useTemplateContentLoader: () => ({ loadTemplateContent: mocks.loadTemplateContent }),
}))

const PickerStub = defineComponent({
  name: 'TemplatePickerDialog',
  emits: { select: (id: number): boolean => id > 0 },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'pick-template', onClick: () => emit('select', 3) })
  },
})

function mountPanel(): ReturnType<typeof mount> {
  return mount(StudentProgramPanel, {
    props: { relationshipId: 1 },
    global: {
      directives: { loading: {} },
      stubs: {
        BaseEmptyState: true,
        TrainingContentEditor: true,
        TemplatePickerDialog: PickerStub,
        ElButton: true,
      },
    },
  })
}

describe('StudentProgramPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('套用模板期間切換星期：內容仍套在點選模板當下的那一天', async () => {
    let resolveContent: (value: EditableContent) => void = () => undefined
    mocks.loadTemplateContent.mockReturnValue(
      new Promise<EditableContent>((resolve) => {
        resolveContent = resolve
      }),
    )
    const wrapper = mountPanel()
    const weekdays = wrapper.findAll('[data-test="program-weekday"]')
    await weekdays[1]!.trigger('click') // 週二
    await wrapper.get('[data-test="pick-template"]').trigger('click')

    await weekdays[4]!.trigger('click') // 模板載入中改看週五
    const content = emptyEditableContent()
    resolveContent(content)
    await flushPromises()

    expect(mocks.setDayContent).toHaveBeenCalledTimes(1)
    expect(mocks.setDayContent).toHaveBeenCalledWith(2, content)
  })
})
