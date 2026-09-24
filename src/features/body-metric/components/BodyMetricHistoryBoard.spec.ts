import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import type { BodyMetricListEntry } from '../types'
import BodyMetricHistoryBoard from './BodyMetricHistoryBoard.vue'

const ToolbarStub = defineComponent({
  name: 'BodyMetricChartToolbar',
  emits: {
    rangeChange: (range: { start: string; end: string }): boolean => Boolean(range.start),
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'range',
        onClick: () => emit('rangeChange', { end: '2026-07-31', start: '2026-07-01' }),
      })
  },
})

const HistoryListStub = defineComponent({
  name: 'BodyMetricHistoryList',
  props: { entries: { type: Array, required: true } },
  emits: {
    delete: (entry: object): boolean => Boolean(entry),
    edit: (entry: object): boolean => Boolean(entry),
  },
  setup(props, { emit }) {
    const entry = props.entries[0] as BodyMetricListEntry
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit', entry) }),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete', entry) }),
      ])
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

function toEntry(item: ReturnType<typeof createBodyMetric>): BodyMetricListEntry {
  return { key: String(item.id), item, clientUuid: item.client_uuid, syncStatus: 'synced' }
}

describe('BodyMetricHistoryBoard', () => {
  beforeEach(() => {
    localStorage.clear()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
  })

  it('空狀態可建立第一筆並轉送日期範圍', async () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        entries: [],
        loading: false,
        isOnline: true,
        isSyncEnabled: false,
        isSyncing: false,
        pendingCount: 0,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
        },
      },
    })

    await wrapper.get('[data-test="range"]').trigger('click')
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    expect(wrapper.emitted('range-change')?.[0]).toEqual([
      { end: '2026-07-31', start: '2026-07-01' },
    ])
    expect(wrapper.emitted('create')).toHaveLength(1)
  })

  it('資料列表轉送 edit 與 delete entry，並顯示 partial warning', async () => {
    const entry = toEntry(createBodyMetric())
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        isRangeIncomplete: true,
        entries: [entry],
        loading: false,
        isOnline: true,
        isSyncEnabled: false,
        isSyncing: false,
        pendingCount: 0,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
          BodyMetricHistoryList: HistoryListStub,
          BodyMetricTrendChart: true,
        },
      },
    })

    expect(wrapper.text()).toContain('僅顯示部分紀錄')
    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([entry])
    expect(wrapper.emitted('delete')?.[0]).toEqual([entry])
  })

  it('趨勢圖排除待同步刪除的紀錄，列表仍完整傳入', () => {
    const kept = toEntry(createBodyMetric({ id: 1, client_uuid: 'kept' }))
    const deleted: BodyMetricListEntry = {
      ...toEntry(createBodyMetric({ id: 2, client_uuid: 'deleted' })),
      syncStatus: 'pending_delete',
    }
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        entries: [kept, deleted],
        loading: false,
        isOnline: true,
        isSyncEnabled: false,
        isSyncing: false,
        pendingCount: 1,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
          BodyMetricHistoryList: HistoryListStub,
          BodyMetricTrendChart: true,
        },
      },
    })

    expect(wrapper.findComponent({ name: 'BodyMetricTrendChart' }).props('items')).toEqual([
      kept.item,
    ])
    expect(wrapper.findComponent({ name: 'BodyMetricHistoryList' }).props('entries')).toEqual([
      kept,
      deleted,
    ])
  })

  it('loading 時不渲染 empty 或歷史資料', () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '', start: '' },
        entries: [],
        loading: true,
        isOnline: true,
        isSyncEnabled: false,
        isSyncing: false,
        pendingCount: 0,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
        },
      },
    })

    expect(wrapper.find('.animate-spin').exists()).toBe(true)
    expect(wrapper.find('[data-test="empty-action"]').exists()).toBe(false)
  })

  it('線上且同步開關開啟時允許手動同步', () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        entries: [],
        loading: false,
        isOnline: true,
        isSyncEnabled: true,
        isSyncing: false,
        pendingCount: 2,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
          BodyMetricHistoryList: HistoryListStub,
          BodyMetricTrendChart: true,
        },
      },
    })

    const syncButton = wrapper.findAll('button').find((btn) => btn.text() === '立即同步')
    expect(syncButton?.attributes('disabled')).toBeUndefined()
  })

  it('離線或關閉同步開關時停用手動同步', async () => {
    const wrapper = mount(BodyMetricHistoryBoard, {
      props: {
        currentChartRange: { end: '2026-07-31', start: '2026-07-01' },
        entries: [],
        loading: false,
        isOnline: false,
        isSyncEnabled: false,
        isSyncing: false,
        pendingCount: 2,
      },
      global: {
        stubs: {
          BaseEmptyState: BaseEmptyStateStub,
          BodyMetricChartToolbar: ToolbarStub,
        },
      },
    })

    expect(wrapper.text()).toContain('待同步 2 筆')
    const syncButton = wrapper.findAll('button').find((btn) => btn.text() === '立即同步')
    expect(syncButton?.attributes('disabled')).toBeDefined()

    await syncButton?.trigger('click')
    expect(wrapper.emitted('sync-now')).toBeUndefined()
  })
})
