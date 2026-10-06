import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CoachingStudentView from './CoachingStudentView.vue'
import type { RelationshipDetail } from '../types'
import type { ApiResponse } from '@/core/types'

const mocks = vi.hoisted(() => ({ get: vi.fn(), error: vi.fn(), feedback: vi.fn() }))
vi.mock('../api', () => ({ coachingRelationshipAPI: { get: mocks.get } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ hasModule: () => true }) }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))

function relationship(id: number): RelationshipDetail {
  return {
    id,
    my_role: 'coach',
    is_active: true,
    counterpart: { nickname: `學員 ${id}`, user_uuid: `student-${id}` },
    created_at: '2026-10-01T00:00:00Z',
    ended_at: null,
    consent_version: 1,
    consent_items: [],
  }
}

// Capture the ID at mount, like the panels' composables do.
const panel = defineComponent({
  props: { relationshipId: { type: Number, required: true } },
  setup(props) {
    const mountedId = props.relationshipId
    return () => h('div', { 'data-test': 'student-panel', 'data-mounted-id': mountedId })
  },
})

async function mountStudent(): Promise<{ wrapper: VueWrapper; router: Router }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/coaching/students/:relationshipId', component: CoachingStudentView }],
  })
  await router.push('/coaching/students/8')
  await router.isReady()
  const wrapper = mount(RouterView, {
    global: {
      plugins: [router],
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
        ElButton: { template: '<button><slot /></button>' },
        ElTabs: { name: 'ElTabs', props: ['modelValue'], template: '<div><slot /></div>' },
        ElTabPane: true,
        ElIcon: true,
        'i-ep-arrow-left': true,
        StudentLogsPanel: panel,
        StudentProgramPanel: panel,
        StudentOverridePanel: panel,
      },
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('CoachingStudentView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.get.mockImplementation((id: number) =>
      Promise.resolve({ result: true, data: relationship(id) }),
    )
  })

  it.each(['logs', 'program', 'overrides'] as const)(
    '顯示學員身分，同一路由切換學員時重新建立 %s 分頁狀態',
    async (tab) => {
      const { wrapper, router } = await mountStudent()
      wrapper.getComponent({ name: 'ElTabs' }).vm.$emit('update:modelValue', tab)
      await flushPromises()
      expect(wrapper.get('[data-test="student-panel"]').attributes('data-mounted-id')).toBe('8')
      await router.push('/coaching/students/9')
      await flushPromises()
      expect(wrapper.get('[data-test="student-panel"]').attributes('data-mounted-id')).toBe('9')
      expect(wrapper.text()).toContain('學員 9')
      expect(wrapper.text()).not.toContain('學員 8')
      expect(mocks.get).toHaveBeenLastCalledWith(9)
      wrapper.unmount()
    },
  )

  it('快速切換後，較晚回來的上一位學員資料不能覆蓋目前畫面', async () => {
    let finishFirst: (response: ApiResponse<RelationshipDetail>) => void = () => {
      throw new Error('First request has not started')
    }
    mocks.get.mockImplementationOnce(
      () =>
        new Promise<ApiResponse<RelationshipDetail>>((resolve) => {
          finishFirst = resolve
        }),
    )
    const { wrapper, router } = await mountStudent()
    expect(wrapper.find('[data-test="student-panel"]').exists()).toBe(false)
    await router.push('/coaching/students/9')
    await flushPromises()
    finishFirst({ result: true, data: relationship(8) })
    await flushPromises()
    expect(wrapper.text()).toContain('學員 9')
    expect(wrapper.text()).not.toContain('學員 8')
    expect(wrapper.get('[data-test="student-panel"]').attributes('data-mounted-id')).toBe('9')
    wrapper.unmount()
  })

  it('關係已解除、本人是學員或查詢失敗時，不掛載管理分頁', async () => {
    for (const data of [
      { ...relationship(8), is_active: false },
      { ...relationship(8), my_role: 'trainee' as const },
    ]) {
      mocks.get.mockResolvedValueOnce({ result: true, data })
      const { wrapper } = await mountStudent()
      expect(wrapper.find('[data-test="student-panel"]').exists()).toBe(false)
      wrapper.unmount()
    }
    mocks.get.mockRejectedValueOnce(new Error('Failed'))
    const { wrapper } = await mountStudent()
    expect(wrapper.find('[data-test="student-panel"]').exists()).toBe(false)
    expect(mocks.feedback).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
