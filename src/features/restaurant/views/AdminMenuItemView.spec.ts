import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, inject, provide, type ComputedRef, type PropType } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { resolveApiUrl } from '@/core/utils/url'

import type { MenuItem, MenuItemFormValue } from '../types'
import { menuItemToForm } from '../utils/menuItemForm'
import AdminMenuItemView from './AdminMenuItemView.vue'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminMenuItemAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
    upload: mocks.upload,
    delete: mocks.remove,
  },
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error, warning: mocks.warning },
  ElMessageBox: { confirm: vi.fn() },
}))

const item: MenuItem = {
  id: 7,
  name: '雞腿便當',
  description: null,
  image_url: null,
  price: 120,
  calories: 750.5,
  protein: 35.25,
  fat: 20,
  carbohydrates: 90.1,
  sodium: 1200,
  is_active: false,
  created_at: '2026-11-01T02:00:00Z',
  updated_at: '2026-11-02T02:00:00Z',
}

const page = (items: MenuItem[]) => ({
  result: true,
  data: { items, total: items.length, page: 1, per_page: 20, total_pages: 1 },
})

const TableStub = defineComponent({
  props: { data: { type: Array as PropType<MenuItem[]>, required: true } },
  setup(props, { slots }) {
    provide(
      'menu-items',
      computed(() => props.data),
    )
    return () => h('div', slots.default?.())
  },
})

const ColumnStub = defineComponent({
  props: { label: String },
  setup(props, { slots }) {
    const items = inject<ComputedRef<MenuItem[]>>(
      'menu-items',
      computed(() => []),
    )
    return () =>
      h(
        'section',
        { 'data-column': props.label },
        items.value.map((row) => h('div', { 'data-row': row.id }, slots.default?.({ row }))),
      )
  },
})

const DialogStub = defineComponent({
  name: 'AdminMenuItemFormDialog',
  props: {
    modelValue: Boolean,
    loading: Boolean,
    editData: { type: Object as PropType<MenuItemFormValue | null>, default: null },
  },
  emits: ['submit', 'update:modelValue'],
  setup() {
    return () => h('div')
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(AdminMenuItemView, {
    global: {
      stubs: {
        AdminMenuItemFormDialog: DialogStub,
        AdminMenuItemToolbar: true,
        BasePageHeader: true,
        BasePagination: true,
        BaseLoading: true,
        BaseLoadError: true,
        BaseEmptyState: true,
        ElTable: TableStub,
        ElTableColumn: ColumnStub,
        ElImage: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
        ElButton: { template: '<button><slot /></button>' },
        ElSwitch: true,
        ElTag: { template: '<span><slot /></span>' },
      },
    },
  })
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue(page([{ ...item }]))
  mocks.upload.mockResolvedValue({
    result: true,
    data: { id: 30, url: '/v1/files/public/new.png', filename: 'new.png' },
  })
})

describe('AdminMenuItemView', () => {
  it('有圖顯示完整 URL，無圖顯示預設圖示與對應的操作（G1）', async () => {
    mocks.list.mockResolvedValueOnce(
      page([
        { ...item, image_url: '/v1/files/public/menu.png' },
        { ...item, id: 8, name: '排骨便當' },
      ]),
    )
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl('/v1/files/public/menu.png'))
    expect(wrapper.get('img').attributes('alt')).toBe('雞腿便當 的代表圖片')
    expect(wrapper.get('[data-column="圖片"] [data-row="8"]').text()).toBe('🍱')
    expect(wrapper.get('button[aria-label="替換菜色 雞腿便當 的圖片"]').text()).toBe('替換圖片')
    expect(wrapper.get('button[aria-label="上傳菜色 排骨便當 的圖片"]').text()).toBe('上傳圖片')
  })

  it('每列選檔送往正確菜色，取消不送出且可重選同檔（G2、G3）', async () => {
    const wrapper = mountView()
    await flushPromises()
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const clickSpy = vi.spyOn(input.element, 'click')
    await wrapper.get('button[aria-label="上傳菜色 雞腿便當 的圖片"]').trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    await input.trigger('change')
    expect(mocks.upload).not.toHaveBeenCalled()

    const file = new File(['image'], 'menu.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    mocks.list.mockResolvedValue(page([{ ...item, image_url: '/v1/files/public/new.png' }]))
    await input.trigger('change')
    await flushPromises()

    expect(mocks.upload).toHaveBeenCalledExactlyOnceWith(item.id, file)
    expect(input.element.value).toBe('')
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl('/v1/files/public/new.png'))
    expect(wrapper.get('button[aria-label="替換菜色 雞腿便當 的圖片"]').text()).toBe('替換圖片')

    await input.trigger('change')
    await flushPromises()
    expect(mocks.upload).toHaveBeenCalledTimes(2)
  })

  it.each([true, false])(
    '新增附圖 upload 成功=%s：菜色保留、對話框關閉（G8、G9）',
    async (uploadSucceeds) => {
      mocks.list.mockResolvedValueOnce(page([]))
      mocks.create.mockResolvedValueOnce({ result: true, data: item })
      if (uploadSucceeds) {
        mocks.list.mockResolvedValue(page([{ ...item, image_url: '/v1/files/public/new.png' }]))
      } else {
        mocks.upload.mockRejectedValueOnce(
          new AppError({
            message: '檔案內容不是有效的圖片格式',
            code: 'BIZ_RULE_VIOLATION',
            status: 400,
            handled: false,
          }),
        )
      }
      const wrapper = mountView()
      await flushPromises()
      await wrapper.get('button').trigger('click')
      const dialog = wrapper.getComponent(DialogStub)
      expect(dialog.props('modelValue')).toBe(true)
      const file = new File(['image'], 'menu.png', { type: 'image/png' })
      dialog.vm.$emit('submit', menuItemToForm(item), file)
      await flushPromises()

      expect(dialog.props('modelValue')).toBe(false)
      expect(wrapper.text()).toContain('雞腿便當')
      expect(mocks.upload).toHaveBeenCalledExactlyOnceWith(item.id, file)
      if (uploadSucceeds) {
        expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl('/v1/files/public/new.png'))
        expect(mocks.error).not.toHaveBeenCalled()
      } else {
        expect(wrapper.find('img').exists()).toBe(false)
        expect(mocks.error).toHaveBeenCalledExactlyOnceWith('檔案內容不是有效的圖片格式')
      }
    },
  )

  it('新增未選圖只建立並關閉對話框（G10）', async () => {
    mocks.create.mockResolvedValueOnce({ result: true, data: item })
    const wrapper = mountView()
    await flushPromises()
    await wrapper.get('button').trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    dialog.vm.$emit('submit', menuItemToForm(item), null)
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('新增失敗保留對話框與表單，不上傳圖片', async () => {
    mocks.create.mockResolvedValueOnce({ result: false, message: '已有同名菜色' })
    const wrapper = mountView()
    await flushPromises()
    await wrapper.get('button').trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    dialog.vm.$emit(
      'submit',
      menuItemToForm(item),
      new File(['image'], 'menu.png', { type: 'image/png' }),
    )
    await flushPromises()
    expect(dialog.props('modelValue')).toBe(true)
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('附圖尚未完成時維持送出狀態，擋下再次確認', async () => {
    let finishUpload!: (response: {
      result: boolean
      data: { id: number; url: string; filename: string }
    }) => void
    mocks.upload.mockReturnValueOnce(
      new Promise((resolve) => {
        finishUpload = resolve
      }),
    )
    mocks.create.mockResolvedValueOnce({ result: true, data: item })
    const wrapper = mountView()
    await flushPromises()
    await wrapper.get('button').trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    const file = new File(['image'], 'menu.png', { type: 'image/png' })
    dialog.vm.$emit('submit', menuItemToForm(item), file)
    await flushPromises()

    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('loading')).toBe(true)
    dialog.vm.$emit('submit', menuItemToForm(item), file)
    await flushPromises()
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.upload).toHaveBeenCalledTimes(1)

    finishUpload({ result: true, data: { id: 30, url: '/menu.png', filename: 'menu.png' } })
    await flushPromises()
    expect(dialog.props('loading')).toBe(false)
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('編輯只送變動欄位，忽略圖片並關閉對話框（F9）', async () => {
    mocks.update.mockResolvedValueOnce({ result: true, data: { ...item, price: 130 } })
    const wrapper = mountView()
    await flushPromises()
    const editButton = wrapper
      .findAll('[data-column="操作"] button')
      .find((button) => button.text() === '編輯')
    await editButton?.trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    expect(dialog.props('editData')).toEqual(menuItemToForm(item))
    dialog.vm.$emit('submit', { ...menuItemToForm(item), price: 130 }, null)
    await flushPromises()

    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(item.id, { price: 130 })
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('未修改內容直接關閉，不送 PATCH（F9）', async () => {
    const wrapper = mountView()
    await flushPromises()
    const editButton = wrapper
      .findAll('[data-column="操作"] button')
      .find((button) => button.text() === '編輯')
    await editButton?.trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    dialog.vm.$emit('submit', menuItemToForm(item), null)
    await flushPromises()

    expect(mocks.update).not.toHaveBeenCalled()
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('編輯遇到 404 重讀後關閉對話框（F12）', async () => {
    const wrapper = mountView()
    await flushPromises()
    mocks.update.mockRejectedValueOnce(
      new AppError({
        message: '菜色不存在或已刪除',
        code: 'RES_NOT_FOUND',
        status: 404,
        handled: false,
      }),
    )
    mocks.list.mockResolvedValueOnce(page([]))
    const editButton = wrapper
      .findAll('[data-column="操作"] button')
      .find((button) => button.text() === '編輯')
    await editButton?.trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    dialog.vm.$emit('submit', { ...menuItemToForm(item), price: 130 }, null)
    await flushPromises()

    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('菜色不存在或已刪除')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(dialog.props('modelValue')).toBe(false)
  })
})
