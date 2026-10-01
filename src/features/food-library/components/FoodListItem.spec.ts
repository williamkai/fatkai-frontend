import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseImageUploadTrigger from '@/components/Base/BaseImageUploadTrigger.vue'
import { createFood } from '../test/fixtures'
import FoodListItem from './FoodListItem.vue'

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
  name: 'BaseListItem',
  setup(_, { slots }) {
    return () => h('div', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
  props: { showDelete: { type: Boolean, default: true } },
  emits: ['edit', 'delete'],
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

const FoodNameBrandStackStub = defineComponent({
  name: 'FoodNameBrandStack',
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h('span', props.name)
  },
})

function mountItem(overrides: Parameters<typeof createFood>[0] = {}) {
  return mount(FoodListItem, {
    props: { food: createFood({ creator_id: 7, ...overrides }) },
    global: {
      components: { BaseImageUploadTrigger },
      stubs: {
        BaseListActions: BaseListActionsStub,
        BaseListItem: BaseListItemStub,
        FoodNameBrandStack: FoodNameBrandStackStub,
      },
    },
  })
}

describe('FoodListItem', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('食物建立者可編輯與刪除，並將正確資料 emit 給父層', async () => {
    authMock.store.user = { id: 7 }
    const wrapper = mountItem()

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[createFood({ creator_id: 7 })]])
    expect(wrapper.emitted('delete')).toEqual([[1]])
  })

  it('非建立者且非管理員時不提供刪除操作', () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountItem()

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })

  it('管理員可刪除其他使用者建立的公開 root 食物', () => {
    authMock.store.isAdmin = true
    const wrapper = mountItem({ is_public: true, parent_id: null })

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(true)
  })

  it('L-068：管理員對非公開 root（他人的私人 Fork）不顯示刪除（後端會回 403）', () => {
    authMock.store.isAdmin = true
    const wrapper = mountItem({ is_public: false, parent_id: 5 })

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })

  describe('canUploadImage', () => {
    function mountUploadItem(overrides: Parameters<typeof createFood>[0] = {}, props = {}) {
      return mount(FoodListItem, {
        props: { food: createFood(overrides), canUploadImage: true, ...props },
        global: {
          components: { BaseImageUploadTrigger },
          stubs: {
            BaseListActions: BaseListActionsStub,
            BaseListItem: BaseListItemStub,
            FoodNameBrandStack: FoodNameBrandStackStub,
          },
        },
      })
    }

    it('沒有自訂圖片時頭像與 suffix 各有一個上傳入口並存', () => {
      const wrapper = mountUploadItem({ image_url: null })

      expect(wrapper.findAll('[aria-label="上傳代表圖片"]')).toHaveLength(2)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('已有自訂圖片時頭像不再是上傳入口，suffix 按鈕標示為更換', () => {
      const wrapper = mountUploadItem({ image_url: '/media/food.png' })

      expect(wrapper.findAll('[aria-label="更換代表圖片"]')).toHaveLength(1)
      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
    })

    it('canUploadImage 為 false 時完全不顯示上傳相關按鈕', () => {
      const wrapper = mountItem()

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
