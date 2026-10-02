import { mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GuideBodyMetricView from './GuideBodyMetricView.vue'
import GuideDietView from './GuideDietView.vue'
import GuideExerciseLibView from './GuideExerciseLibView.vue'
import GuideFileView from './GuideFileView.vue'
import GuideFoodLibView from './GuideFoodLibView.vue'
import GuideIntroView from './GuideIntroView.vue'
import GuideNoteView from './GuideNoteView.vue'
import GuideWorkoutView from './GuideWorkoutView.vue'

const mocks = vi.hoisted(() => ({
  authStore: {
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

const BasePageHeaderStub = defineComponent({
  name: 'BasePageHeader',
  props: {
    icon: { type: String, required: true },
    subtitle: { type: String, required: true },
    title: { type: String, required: true },
  },
  setup(props) {
    return () => h('h1', { 'data-test': 'page-title' }, props.title)
  },
})

const GuideMediaFigureStub = defineComponent({
  name: 'GuideMediaFigure',
  props: {
    alt: { type: String, required: true },
    imageSrc: { type: String, required: true },
  },
  setup(props, { slots }) {
    return () =>
      h('figure', { 'data-test': 'guide-figure' }, [
        h('img', { alt: props.alt, src: props.imageSrc }),
        slots.caption?.(),
      ])
  },
})

const ElAlertStub = defineComponent({
  name: 'ElAlert',
  setup(_, { slots }) {
    return () => h('aside', [slots.title?.(), slots.default?.()])
  },
})

function mountGuide(component: Component): VueWrapper {
  return mount(component, {
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BasePageHeader: BasePageHeaderStub,
        ElAlert: ElAlertStub,
        ElIcon: true,
        GuideMediaFigure: GuideMediaFigureStub,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

const guideCases: Array<{
  component: Component
  figures: number
  sectionIds: string[]
  title: string
}> = [
  {
    component: GuideIntroView,
    figures: 2,
    sectionIds: [
      'rules',
      'guide-module-database',
      'guide-module-records',
      'guide-module-other',
      'registration',
      'account',
      'account-profile',
      'account-modules',
    ],
    title: '新手上路與規範',
  },
  {
    component: GuideDietView,
    figures: 3,
    sectionIds: ['diet-start', 'diet-analysis', 'diet-add-drawer'],
    title: '飲食紀錄導覽',
  },
  {
    component: GuideWorkoutView,
    figures: 7,
    sectionIds: [
      'workout-basics',
      'workout-month',
      'workout-add-summary',
      'workout-exercise-picker',
      'workout-set-timer',
      'workout-import',
      'workout-edit-mode',
    ],
    title: '健身紀錄導覽',
  },
  {
    component: GuideBodyMetricView,
    figures: 2,
    sectionIds: ['body-metric-main', 'body-metric-add-form'],
    title: '體態紀錄導覽',
  },
  {
    component: GuideFoodLibView,
    figures: 2,
    sectionIds: ['food-lib-start', 'food-lib-add'],
    title: '食物庫導覽',
  },
  {
    component: GuideExerciseLibView,
    figures: 2,
    sectionIds: ['exercise-lib-start', 'exercise-lib-add'],
    title: '動作庫導覽',
  },
  {
    component: GuideNoteView,
    figures: 4,
    sectionIds: ['note-start', 'note-edit', 'note-images', 'note-toc'],
    title: '筆記功能導覽',
  },
  {
    component: GuideFileView,
    figures: 0,
    sectionIds: ['file-start'],
    title: '檔案模組導覽',
  },
]

describe('Home guide article views', () => {
  beforeEach(() => {
    mocks.authStore.user = null
  })

  it.each(guideCases)(
    '$title 的頁首、TOC section ids、圖片與替代文字契約完整',
    ({ component, figures, sectionIds, title }) => {
      const wrapper = mountGuide(component)

      expect(wrapper.get('[data-test="page-title"]').text()).toBe(title)
      sectionIds.forEach((id) => {
        expect(wrapper.find(`#${id}`).exists()).toBe(true)
      })
      expect(wrapper.findAll('[data-test="guide-figure"]')).toHaveLength(figures)
      expect(
        wrapper
          .findAll('[data-test="guide-figure"] img')
          .every(
            (image) =>
              image.attributes('src')?.startsWith('/images/guide/') &&
              Boolean(image.attributes('alt')),
          ),
      ).toBe(true)
    },
  )

  it('其他工具的備援段落涵蓋筆記、檔案、財務、聊天室、約會邀請與圖片轉換', () => {
    const wrapper = mountGuide(GuideIntroView)
    const section = wrapper.get('#guide-module-other')
    for (const name of ['筆記', '檔案', '財務', '聊天室', '約會邀請', '圖片轉換']) {
      expect(section.text()).toContain(name)
    }
    expect(section.get('h2').text()).toBe('其他工具')
  })

  it('Intro 依登入狀態顯示正確帳戶 CTA，File／Note 互相提供導覽連結', () => {
    const guestIntro = mountGuide(GuideIntroView)
    expect(guestIntro.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toContain(
      '/login',
    )

    mocks.authStore.user = { id: 1 }
    const memberIntro = mountGuide(GuideIntroView)
    expect(memberIntro.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toContain(
      '/user/profile?tab=modules',
    )

    expect(
      mountGuide(GuideFileView)
        .findAllComponents(RouterLinkStub)
        .map((link) => link.props('to')),
    ).toContain('/guide/note')
    expect(
      mountGuide(GuideNoteView)
        .findAllComponents(RouterLinkStub)
        .map((link) => link.props('to')),
    ).toContain('/guide/file')
  })
})
