import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseImageUploadTrigger from '@/components/Base/BaseImageUploadTrigger.vue'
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
      components: { BaseImageUploadTrigger },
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

  describe('canUploadImage', () => {
    function mountUploadCard(overrides: Parameters<typeof createExercise>[0] = {}, props = {}) {
      return mount(ExerciseCard, {
        props: { exercise: createExercise(overrides), canUploadImage: true, ...props },
        global: {
          components: { BaseImageUploadTrigger },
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

    it('沒有自訂圖片時（即使部位對得到 PNG 圖示）顯示整塊上傳入口，而不是更換按鈕', () => {
      // 回歸測試：resolveExercisePartIcon 對已知部位一律回傳 PNG 路徑，不能拿
      // isIconImageUrl 當「有沒有自訂圖片」的判斷依據，否則這個分支永遠不會成立。
      const wrapper = mountUploadCard({ part: '腿', image_url: null })

      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('已有自訂圖片時顯示更換按鈕，不是整塊上傳入口', () => {
      const wrapper = mountUploadCard({ image_url: '/media/exercise.png' })

      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
    })

    it('canUploadImage 為 false 時完全不顯示上傳相關按鈕', () => {
      const wrapper = mountCard(createExercise({ image_url: null }))

      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('選取檔案後 emit upload-image', async () => {
      const wrapper = mountUploadCard({ image_url: null })
      const file = new File(['bytes'], 'photo.png', { type: 'image/png' })
      const input = wrapper.get('input[type="file"]')
      Object.defineProperty(input.element, 'files', { value: [file] })

      await input.trigger('change')

      expect(wrapper.emitted('upload-image')?.[0]).toEqual([file])
    })

    it('isUploadingImage 為 true 時上傳按鈕被 disable', () => {
      const wrapper = mountUploadCard({ image_url: null }, { isUploadingImage: true })

      expect(wrapper.find('[aria-label="上傳代表圖片"]').attributes('disabled')).toBeDefined()
    })
  })
})
