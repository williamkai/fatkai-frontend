import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'

import HomeDomainMigrationNotice from './HomeDomainMigrationNotice.vue'

const ElAlertStub = defineComponent({
  name: 'ElAlert',
  emits: ['close'],
  setup(_, { emit, slots }) {
    return () =>
      h('div', { 'data-test': 'alert' }, [
        slots.title?.(),
        slots.default?.(),
        h(
          'button',
          {
            'data-test': 'close',
            onClick: () => emit('close'),
            type: 'button',
          },
          'close',
        ),
      ])
  },
})

function mountNotice() {
  return mount(HomeDomainMigrationNotice, {
    global: {
      stubs: { ElAlert: ElAlertStub },
    },
  })
}

describe('HomeDomainMigrationNotice', () => {
  afterEach(() => {
    history.replaceState(null, '', '/')
  })

  it('一般 canonical host 不顯示搬家提示', () => {
    history.replaceState(null, '', '/home')

    expect(mountNotice().find('[data-test="alert"]').exists()).toBe(false)
  })

  it('開發預覽保留 path/query/hash 組成 canonical link，關閉後本次掛載不再顯示', async () => {
    history.replaceState(null, '', '/guide?previewDomainNotice=1#rules')
    const wrapper = mountNotice()

    expect(wrapper.text()).toContain('開發預覽模式')
    expect(wrapper.get('a').attributes('href')).toBe(
      'https://fatkai.idv.tw/guide?previewDomainNotice=1#rules',
    )

    await wrapper.get('[data-test="close"]').trigger('click')

    expect(wrapper.find('[data-test="alert"]').exists()).toBe(false)
  })
})
