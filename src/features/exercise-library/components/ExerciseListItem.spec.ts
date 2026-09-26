import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseImageUploadTrigger from '@/components/Base/BaseImageUploadTrigger.vue'
import { createExercise } from '../test/fixtures'
import ExerciseListItem from './ExerciseListItem.vue'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

const BaseListItemStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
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

function mountItem(exercise = createExercise()) {
  return mount(ExerciseListItem, {
    props: { exercise },
    global: {
      components: { BaseImageUploadTrigger },
      stubs: {
        BaseListActions: BaseListActionsStub,
        BaseListItem: BaseListItemStub,
        ElIcon: true,
        IEpLock: true,
      },
    },
  })
}

describe('ExerciseListItem', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('建立者操作轉為 edit／delete emits', async () => {
    const exercise = createExercise({ creator_id: 7 })
    authMock.store.user = { id: 7 }
    const wrapper = mountItem(exercise)

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[exercise]])
    expect(wrapper.emitted('delete')).toEqual([[exercise.id]])
  })

  it('非建立者隱藏 delete，私人與空值資料仍有清楚 fallback', () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountItem(
      createExercise({
        creator_id: 7,
        is_public: false,
        part: null,
        exercise_type: null,
        description: null,
      }),
    )

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('未分類器材')
    expect(wrapper.text()).toContain('全身')
    expect(wrapper.text()).toContain('無描述')
  })

  describe('canUploadImage', () => {
    function mountUploadItem(overrides: Parameters<typeof createExercise>[0] = {}, props = {}) {
      return mount(ExerciseListItem, {
        props: { exercise: createExercise(overrides), canUploadImage: true, ...props },
        global: {
          components: { BaseImageUploadTrigger },
          stubs: {
            BaseListActions: BaseListActionsStub,
            BaseListItem: BaseListItemStub,
            ElIcon: true,
            IEpLock: true,
          },
        },
      })
    }

    it('沒有自訂圖片時（即使部位對得到 PNG 圖示）頭像與 suffix 各有一個上傳入口並存', () => {
      // 回歸測試：resolveExercisePartIcon 對已知部位一律回傳 PNG 路徑，不能拿
      // isIconImageUrl 當「有沒有自訂圖片」的判斷依據，否則頭像上傳入口永遠不會出現。
      const wrapper = mountUploadItem({ part: '腿', image_url: null })

      expect(wrapper.findAll('[aria-label="上傳代表圖片"]')).toHaveLength(2)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('已有自訂圖片時頭像不再是上傳入口，suffix 按鈕標示為更換', () => {
      const wrapper = mountUploadItem({ image_url: '/media/exercise.png' })

      // 頭像上沒有任何上傳按鈕（避免擋住點擊放大），只有 suffix 那顆
      expect(wrapper.findAll('[aria-label="更換代表圖片"]')).toHaveLength(1)
      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
    })

    it('canUploadImage 為 false 時完全不顯示上傳相關按鈕', () => {
      const wrapper = mountItem(createExercise({ image_url: null }))

      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('選取檔案後 emit upload-image', async () => {
      const wrapper = mountUploadItem({ image_url: null })
      const file = new File(['bytes'], 'photo.png', { type: 'image/png' })
      const input = wrapper.get('input[type="file"]')
      Object.defineProperty(input.element, 'files', { value: [file] })

      await input.trigger('change')

      expect(wrapper.emitted('upload-image')?.[0]).toEqual([file])
    })

    it('isUploadingImage 為 true 時所有上傳入口都被 disable', () => {
      const wrapper = mountUploadItem({ image_url: null }, { isUploadingImage: true })

      const buttons = wrapper.findAll('[aria-label="上傳代表圖片"]')
      expect(buttons).toHaveLength(2)
      buttons.forEach((button) => expect(button.attributes('disabled')).toBeDefined())
    })
  })
})
