import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createExercise } from '../test/fixtures'
import ExerciseCard from './ExerciseCard.vue'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  props: {
    showDelete: { type: Boolean, default: true },
  },
  emits: ['delete', 'edit'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        props.showDelete
          ? h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete')
          : null,
      ])
  },
})

function mountCard(exercise = createExercise()) {
  return mount(ExerciseCard, {
    props: { exercise },
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BaseCardActions: BaseCardActionsStub,
        ElIcon: true,
        ElImage: true,
        IEpLock: true,
      },
    },
  })
}

describe('ExerciseCard', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('建立者可編輯與刪除自己的動作，事件帶正確資料', async () => {
    const exercise = createExercise({ creator_id: 7 })
    authMock.store.user = { id: 7 }
    const wrapper = mountCard(exercise)

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[exercise]])
    expect(wrapper.emitted('delete')).toEqual([[exercise.id]])
  })

  it('非建立者不可刪除，管理員可刪除其他使用者資料', async () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountCard(createExercise({ creator_id: 7 }))
    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)

    authMock.store.isAdmin = true
    const adminWrapper = mountCard(createExercise({ creator_id: 7 }))
    expect(adminWrapper.find('[data-test="delete"]').exists()).toBe(true)
  })

  it('優先顯示後端圖片，沒有圖片時依部位顯示 icon 與 fallback 文案', () => {
    const imageWrapper = mountCard(
      createExercise({
        image_url: '/media/exercise.png',
      }),
    )
    expect(imageWrapper.getComponent({ name: 'ElImage' }).attributes('src')).toContain(
      '/media/exercise.png',
    )

    const fallbackWrapper = mountCard(
      createExercise({
        part: null,
        exercise_type: null,
        description: null,
      }),
    )
    expect(fallbackWrapper.text()).toContain('全身')
    expect(fallbackWrapper.text()).toContain('自由重量')
    expect(fallbackWrapper.text()).toContain('暫無筆記')
  })
})
