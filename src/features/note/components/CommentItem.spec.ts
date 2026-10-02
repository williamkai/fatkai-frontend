import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElCheckboxStub, ElInputStub } from '../test/componentStubs'
import CommentItem from './CommentItem.vue'
import type { CommentRead } from '../types'

function createComment(overrides: Partial<CommentRead> = {}): CommentRead {
  return {
    id: 1,
    note_id: 10,
    parent_comment_id: null,
    is_anonymous: false,
    is_deleted: false,
    author_uuid: 'user-public-uuid',
    author_nickname: '小明',
    content: '留言內容',
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    ...overrides,
  }
}

function mountItem(props: {
  comment: CommentRead
  isOwn: boolean
  onUpdate?: (content: string) => Promise<boolean>
}) {
  return mount(CommentItem, {
    props: {
      comment: props.comment,
      isOwn: props.isOwn,
      onUpdate: props.onUpdate ?? vi.fn().mockResolvedValue(true),
    },
    global: {
      stubs: {
        ElInput: ElInputStub,
        ElCheckbox: ElCheckboxStub,
        ElButton: ElButtonStub,
      },
    },
  })
}

describe('CommentItem', () => {
  it('顯示暱稱、時間與內容', () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: false })

    expect(wrapper.text()).toContain('小明')
    expect(wrapper.text()).toContain('留言內容')
  })

  it('匿名留言一律顯示「匿名使用者」，忽略 author_nickname', () => {
    const wrapper = mountItem({
      comment: createComment({ is_anonymous: true, author_nickname: '小明' }),
      isOwn: false,
    })

    expect(wrapper.text()).toContain('匿名使用者')
    expect(wrapper.text()).not.toContain('小明')
  })

  it('author_nickname 為 null 時顯示「未設定暱稱」', () => {
    const wrapper = mountItem({
      comment: createComment({ author_nickname: null }),
      isOwn: false,
    })

    expect(wrapper.text()).toContain('未設定暱稱')
  })

  it('updated_at 與 created_at 不同時顯示「已編輯」標記', () => {
    const wrapper = mountItem({
      comment: createComment({ updated_at: '2026-08-02T00:00:00Z' }),
      isOwn: false,
    })

    expect(wrapper.text()).toContain('已在')
    expect(wrapper.text()).toContain('編輯')
  })

  it('updated_at 與 created_at 相同時不顯示已編輯標記', () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: false })

    expect(wrapper.text()).not.toContain('已在')
  })

  it('已刪除留言不顯示已編輯標記，即使 updated_at 不同', () => {
    const wrapper = mountItem({
      comment: createComment({
        is_deleted: true,
        content: null,
        updated_at: '2026-08-02T00:00:00Z',
      }),
      isOwn: false,
    })

    expect(wrapper.text()).not.toContain('已在')
  })

  it('已刪除留言顯示「此留言已刪除」，不顯示原內容', () => {
    const wrapper = mountItem({
      comment: createComment({ is_deleted: true, content: null }),
      isOwn: false,
    })

    expect(wrapper.text()).toContain('此留言已刪除')
  })

  it('非本人留言不顯示編輯／刪除按鈕', () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: false })

    expect(wrapper.text()).not.toContain('編輯')
    expect(wrapper.text()).not.toContain('刪除')
  })

  it('本人留言顯示編輯／刪除按鈕，已刪除留言則不顯示', () => {
    const own = mountItem({ comment: createComment(), isOwn: true })
    expect(own.text()).toContain('編輯')
    expect(own.text()).toContain('刪除')

    const deleted = mountItem({
      comment: createComment({ is_deleted: true, content: null }),
      isOwn: true,
    })
    expect(deleted.text()).not.toContain('編輯')
  })

  it('點擊刪除觸發 delete emit', async () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: true })

    const buttons = wrapper.findAll('button')
    const deleteButton = buttons.find((btn) => btn.text() === '刪除')
    await deleteButton?.trigger('click')

    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('點擊編輯進入編輯模式，改渲染 CommentForm 而非靜態內容', async () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: true })

    const buttons = wrapper.findAll('button')
    const editButton = buttons.find((btn) => btn.text() === '編輯')
    await editButton?.trigger('click')

    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('編輯送出成功時退出編輯模式，並把內容轉呼叫 onUpdate', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true)
    const wrapper = mountItem({ comment: createComment(), isOwn: true, onUpdate })

    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '編輯')
      ?.trigger('click')
    await wrapper.find('textarea').setValue('修改後的內容')
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '儲存')
      ?.trigger('click')
    await wrapper.vm.$nextTick()

    expect(onUpdate).toHaveBeenCalledWith('修改後的內容')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('編輯送出失敗時停留在編輯模式', async () => {
    const onUpdate = vi.fn().mockResolvedValue(false)
    const wrapper = mountItem({ comment: createComment(), isOwn: true, onUpdate })

    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '編輯')
      ?.trigger('click')
    await wrapper.find('textarea').setValue('修改後的內容')
    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '儲存')
      ?.trigger('click')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('取消編輯回到靜態內容顯示', async () => {
    const wrapper = mountItem({ comment: createComment(), isOwn: true })

    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '編輯')
      ?.trigger('click')
    expect(wrapper.find('textarea').exists()).toBe(true)

    await wrapper
      .findAll('button')
      .find((btn) => btn.text() === '取消')
      ?.trigger('click')

    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.text()).toContain('留言內容')
  })
})
