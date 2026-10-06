import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElButton, ElInput, ElTabs, ElTabPane } from 'element-plus'
import CoachingHomeView from './CoachingHomeView.vue'
import CoachingRelationshipPanel from '../components/CoachingRelationshipPanel.vue'
import BaseCardActions from '@/components/Base/BaseCardActions.vue'
import type { RelationshipQueryParams, RelationshipSummary, TemplateSummary } from '../types'

const mocks = vi.hoisted(() => ({
  relationships: vi.fn(),
  end: vi.fn(),
  invitations: vi.fn(),
  createInvitation: vi.fn(),
  revoke: vi.fn(),
  templates: vi.fn(),
  deleteTemplate: vi.fn(),
  getTemplate: vi.fn(),
  push: vi.fn(),
  confirm: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))
const isCoach = ref(true)
const canUseTemplates = ref(true)

vi.mock('../composables/useCoachingAccess', () => ({
  useCoachingAccess: () => ({
    isCoach,
    canUseTemplates,
    applyStatus: ref(null),
    isApplying: ref(false),
    applyForCoach: vi.fn(),
  }),
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ hasModule: () => true }) }))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('../api', () => ({
  coachingRelationshipAPI: { list: mocks.relationships, end: mocks.end },
  coachingInvitationAPI: {
    list: mocks.invitations,
    create: mocks.createInvitation,
    revoke: mocks.revoke,
  },
  trainingTemplateAPI: {
    list: mocks.templates,
    delete: mocks.deleteTemplate,
    getById: mocks.getTemplate,
  },
}))
vi.mock('element-plus', async (importOriginal) => ({
  ...(await importOriginal<typeof import('element-plus')>()),
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: vi.fn() }))

function mountHome(): VueWrapper {
  return mount(CoachingHomeView, {
    global: {
      components: { ElTabs, ElTabPane, ElButton, ElInput, BaseCardActions },
      directives: { loading: {} },
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: true,
        CoachApplyCard: true,
        BaseCard: { template: '<div><slot /></div>' },
        ElIcon: true,
        ElTag: true,
        ElDialog: true,
        ElPagination: {
          name: 'ElPagination',
          props: ['currentPage'],
          template:
            '<button data-test="next-page" @click="$emit(\'current-change\', 2)">第二頁</button>',
        },
        TemplateEditDrawer: {
          name: 'TemplateEditDrawer',
          props: ['visible', 'isEditing'],
          template: '<div />',
        },
        'i-ep-edit': true,
        'i-ep-delete': true,
        'i-ep-refresh': true,
        'i-ep-plus': true,
        'i-ep-link': true,
        'i-ep-arrow-left': true,
        'i-ep-circle-check': true,
        'i-ep-copy-document': true,
      },
    },
  })
}

async function selectTab(wrapper: VueWrapper, label: string): Promise<void> {
  const tab = wrapper.findAll('[role="tab"]').find((item) => item.text() === label)
  if (!tab) throw new Error(`Missing tab: ${label}`)
  await tab.trigger('click')
  await flushPromises()
}

describe('CoachingHomeView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isCoach.value = true
    canUseTemplates.value = true
    mocks.confirm.mockResolvedValue('confirm')
    mocks.relationships.mockImplementation((params: RelationshipQueryParams) => {
      const item: RelationshipSummary = {
        id: 8,
        my_role: params.as ?? 'trainee',
        is_active: true,
        counterpart: {
          user_uuid: 'counterpart',
          nickname: params.as === 'coach' ? '學員甲' : '教練甲',
        },
        created_at: '2026-10-01T00:00:00Z',
        ended_at: null,
        consent_version: 1,
      }
      return Promise.resolve({ result: true, data: { items: [item], total: 40 } })
    })
    mocks.invitations.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    const template: TemplateSummary = {
      id: 3,
      title: '推拉腿',
      note: null,
      set_count: 3,
      version: 1,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    }
    mocks.templates.mockResolvedValue({ result: true, data: { items: [template], total: 1 } })
    mocks.getTemplate.mockResolvedValue({ result: true, data: { ...template, sets: [] } })
    mocks.deleteTemplate.mockResolvedValue({ result: true })
    mocks.end.mockResolvedValue({ result: true })
  })

  it('預設開啟我的學員，每個分頁首次開啟才載入，切換保留名單頁碼與空邀請列表', async () => {
    const wrapper = mountHome()
    await flushPromises()
    expect(mocks.relationships).toHaveBeenCalledTimes(1)
    expect(mocks.relationships).toHaveBeenLastCalledWith(expect.objectContaining({ as: 'coach' }))
    expect(wrapper.get('[data-test="coaching-role-tabs"] [aria-selected="true"]').text()).toBe(
      '我的學員',
    )
    expect(mocks.invitations).not.toHaveBeenCalled()
    expect(mocks.templates).not.toHaveBeenCalled()

    await selectTab(wrapper, '我的學員')
    expect(mocks.relationships).toHaveBeenCalledTimes(1)
    const coachPanel = wrapper
      .findAllComponents(CoachingRelationshipPanel)
      .find((panel) => panel.props('role') === 'coach')
    if (!coachPanel) throw new Error('Missing coach panel')
    await coachPanel.get('[data-test="next-page"]').trigger('click')
    await flushPromises()
    expect(mocks.relationships).toHaveBeenLastCalledWith(
      expect.objectContaining({ as: 'coach', page: 2 }),
    )

    await selectTab(wrapper, '邀請學員')
    expect(mocks.invitations).toHaveBeenCalledTimes(1)
    await selectTab(wrapper, '課表模板庫')
    expect(mocks.templates).toHaveBeenCalledTimes(1)
    await selectTab(wrapper, '學員名單')
    await selectTab(wrapper, '邀請學員')
    await selectTab(wrapper, '我的教練')
    await selectTab(wrapper, '我的學員')
    await selectTab(wrapper, '學員名單')
    expect(coachPanel.getComponent({ name: 'ElPagination' }).props('currentPage')).toBe(2)
    expect(mocks.relationships).toHaveBeenCalledTimes(3)
    expect(mocks.invitations).toHaveBeenCalledTimes(1)
    expect(mocks.templates).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('刪除模板、解除關係及手動整理會重新查詢對應列表', async () => {
    const wrapper = mountHome()
    await flushPromises()
    await selectTab(wrapper, '我的學員')
    await wrapper
      .get('[data-test="relationships-coach"] [data-test="relationship-end"]')
      .trigger('click')
    await flushPromises()
    expect(mocks.end).toHaveBeenCalledWith(8)
    expect(mocks.relationships).toHaveBeenCalledTimes(2)

    await selectTab(wrapper, '課表模板庫')
    await wrapper.get('[data-test="template-actions"] [aria-label="編輯"]').trigger('click')
    await flushPromises()
    expect(mocks.getTemplate).toHaveBeenCalledWith(3)
    expect(mocks.deleteTemplate).not.toHaveBeenCalled()
    expect(wrapper.getComponent({ name: 'TemplateEditDrawer' }).props('visible')).toBe(true)
    expect(wrapper.getComponent({ name: 'TemplateEditDrawer' }).props('isEditing')).toBe(true)

    await wrapper.get('[data-test="template-actions"] [aria-label="刪除"]').trigger('click')
    await flushPromises()
    expect(mocks.deleteTemplate).toHaveBeenCalledWith(3)
    expect(mocks.templates).toHaveBeenCalledTimes(2)

    await selectTab(wrapper, '邀請學員')
    const refresh = wrapper.get('[aria-label="重新整理學員邀請"]')
    await refresh.trigger('click')
    await flushPromises()
    expect(mocks.invitations).toHaveBeenCalledTimes(2)
    expect(mocks.templates).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('關係開始日以臺北曆日顯示：UTC 前一日 20:30 是臺北隔日', async () => {
    mocks.relationships.mockResolvedValue({
      result: true,
      data: {
        items: [
          {
            id: 9,
            my_role: 'coach',
            is_active: true,
            counterpart: { user_uuid: 'late', nickname: '深夜學員' },
            created_at: '2026-10-05T20:30:00Z',
            ended_at: null,
            consent_version: 1,
          },
        ],
        total: 1,
      },
    })
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('[data-test="relationship-card"]').text()).toContain('2026-10-06 開始')
    wrapper.unmount()
  })

  it('邀請的建立日、有效期限與接受日以臺北曆日顯示', async () => {
    mocks.invitations.mockResolvedValue({
      result: true,
      data: {
        items: [
          {
            id: 4,
            status: 'accepted',
            consent_version: 1,
            created_at: '2026-10-05T20:30:00Z',
            expires_at: '2026-10-12T16:30:00Z',
            accepted_at: '2026-10-06T17:00:00Z',
            revoked_at: null,
            relationship_id: 8,
          },
        ],
        total: 1,
      },
    })
    const wrapper = mountHome()
    await flushPromises()
    await selectTab(wrapper, '我的學員')
    await selectTab(wrapper, '邀請學員')

    const text = wrapper.text()
    expect(text).toContain('建立日期 2026-10-06')
    expect(text).toContain('有效期限 2026-10-13')
    expect(text).toContain('接受日期 2026-10-07')
    wrapper.unmount()
  })

  it('非教練預設開啟我的教練，不先顯示成為教練的申請卡', async () => {
    isCoach.value = false
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('[data-test="coaching-role-tabs"] [aria-selected="true"]').text()).toBe(
      '我的教練',
    )
    expect(mocks.relationships).toHaveBeenLastCalledWith(expect.objectContaining({ as: 'trainee' }))
    wrapper.unmount()
  })

  it('沒有動作庫權限不載入模板；教練權限移除後不保留教練工具', async () => {
    canUseTemplates.value = false
    const wrapper = mountHome()
    await flushPromises()
    await selectTab(wrapper, '我的學員')
    await selectTab(wrapper, '課表模板庫')
    expect(mocks.templates).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('課表模板庫需開通動作庫模組')
    isCoach.value = false
    await flushPromises()
    expect(wrapper.find('[data-test="coaching-tools-tabs"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="relationships-coach"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('新增入口先顯示建立畫面，確認後才產生連結；完成後清除一次性連結', async () => {
    mocks.createInvitation.mockResolvedValue({
      result: true,
      data: { token: 'one-time-invitation-token' },
    })
    const wrapper = mountHome()
    await flushPromises()
    await selectTab(wrapper, '我的學員')
    await selectTab(wrapper, '邀請學員')
    await wrapper.get('[aria-label="建立學員邀請"]').trigger('click')
    expect(wrapper.find('[data-test="invitation-create-page"]').exists()).toBe(true)
    expect(mocks.createInvitation).not.toHaveBeenCalled()

    await wrapper.get('[data-test="invitation-create"]').trigger('click')
    await flushPromises()
    expect(mocks.createInvitation).toHaveBeenCalledTimes(1)
    expect(mocks.invitations).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="invitation-share-page"]').exists()).toBe(true)
    const input = wrapper.get('input[data-test="invitation-link"]').element as HTMLInputElement
    expect(input.value).toContain('#tk=one-time-invitation-token')

    await wrapper.get('[data-test="invitation-done"]').trigger('click')
    expect(wrapper.find('[data-test="invitation-share-page"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="建立學員邀請"]').exists()).toBe(true)
    await selectTab(wrapper, '學員名單')
    await selectTab(wrapper, '邀請學員')
    expect(mocks.invitations).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('建立失敗時保留建立畫面，可以再試一次', async () => {
    mocks.createInvitation.mockResolvedValueOnce({ result: false, message: '請稍後再試' })
    mocks.createInvitation.mockResolvedValueOnce({ result: true, data: { token: 'retry-token' } })
    const wrapper = mountHome()
    await flushPromises()
    await selectTab(wrapper, '我的學員')
    await selectTab(wrapper, '邀請學員')
    await wrapper.get('[aria-label="建立學員邀請"]').trigger('click')
    await wrapper.get('[data-test="invitation-create"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="invitation-create-page"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="invitation-share-page"]').exists()).toBe(false)
    await wrapper.get('[data-test="invitation-create"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="invitation-share-page"]').exists()).toBe(true)
    expect(mocks.createInvitation).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})
