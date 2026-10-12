import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TurnstileInstance, TurnstileRenderOptions } from '@/features/auth/types'
import TurnstileField from './TurnstileField.vue'

const mocks = vi.hoisted(() => ({
  loadTurnstileScript: vi.fn(),
}))

vi.mock('../composables/loadTurnstileScript', () => ({
  loadTurnstileScript: mocks.loadTurnstileScript,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function installTurnstile(): {
  instance: TurnstileInstance
  remove: ReturnType<typeof vi.fn>
  render: ReturnType<typeof vi.fn>
  reset: ReturnType<typeof vi.fn>
} {
  let renderSequence = 0
  const render = vi.fn((): string => `widget-${++renderSequence}`)
  const remove = vi.fn()
  const reset = vi.fn()
  const instance: TurnstileInstance = {
    render,
    remove,
    reset,
  }
  window.turnstile = instance
  return { instance, remove, render, reset }
}

describe('TurnstileField', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.loadTurnstileScript.mockResolvedValue(undefined)
    delete window.turnstile
  })

  afterEach(() => {
    delete window.turnstile
  })

  it('缺少 site key 時顯示 role=alert，清空 token 且不載入腳本', async () => {
    const wrapper = mount(TurnstileField, {
      props: {
        modelValue: 'stale-token',
        siteKey: '',
      },
    })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('人機驗證暫時無法使用')
    expect(wrapper.emitted('update:modelValue')).toEqual([['']])
    expect(mocks.loadTurnstileScript).not.toHaveBeenCalled()
  })

  it('載入成功後建立 widget，callback／expired／error 都同步 v-model', async () => {
    const { render, remove, reset } = installTurnstile()
    const wrapper = mount(TurnstileField, {
      props: {
        modelValue: '',
        siteKey: 'site-key',
        theme: 'dark',
        size: 'compact',
      },
    })
    await flushPromises()

    expect(render).toHaveBeenCalledTimes(1)
    const options = render.mock.calls[0]?.[1] as TurnstileRenderOptions
    expect(options).toMatchObject({
      sitekey: 'site-key',
      theme: 'dark',
      size: 'compact',
    })

    options.callback?.('verified-token')
    options['expired-callback']?.()
    options['error-callback']?.()
    expect(wrapper.emitted('update:modelValue')).toEqual([[''], ['verified-token'], [''], ['']])

    const exposed = wrapper.vm as unknown as { reset: () => void }
    exposed.reset()
    expect(reset).toHaveBeenCalledWith('widget-1')

    wrapper.unmount()
    expect(remove).toHaveBeenCalledWith('widget-1')
  })

  it('腳本載入失敗時顯示可重試錯誤，重試成功後建立 widget', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.loadTurnstileScript
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(undefined)
    const { render } = installTurnstile()
    const wrapper = mount(TurnstileField, {
      props: {
        modelValue: '',
        siteKey: 'site-key',
      },
    })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('載入失敗')
    expect(render).not.toHaveBeenCalled()

    await wrapper.get('.retry-button').trigger('click')
    await flushPromises()

    expect(mocks.loadTurnstileScript).toHaveBeenCalledTimes(2)
    expect(render).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    warning.mockRestore()
  })

  it('theme 或 size 改變時移除舊 widget 並依新設定重建', async () => {
    const { render, remove } = installTurnstile()
    const wrapper = mount(TurnstileField, {
      props: {
        modelValue: '',
        siteKey: 'site-key',
        theme: 'light',
        size: 'normal',
      },
    })
    await flushPromises()

    await wrapper.setProps({
      theme: 'dark',
      size: 'flexible',
    })
    await flushPromises()

    expect(remove).toHaveBeenCalledWith('widget-1')
    expect(render).toHaveBeenCalledTimes(2)
    expect(render.mock.calls[1]?.[1]).toMatchObject({
      theme: 'dark',
      size: 'flexible',
    })
    wrapper.unmount()
  })

  it('腳本仍在載入時離頁，晚到結果不得建立殘留 widget', async () => {
    const deferred = createDeferred<void>()
    mocks.loadTurnstileScript.mockReturnValueOnce(deferred.promise)
    const { render } = installTurnstile()
    const wrapper = mount(TurnstileField, {
      props: {
        modelValue: '',
        siteKey: 'site-key',
      },
    })

    wrapper.unmount()
    deferred.resolve(undefined)
    await flushPromises()

    expect(render).not.toHaveBeenCalled()
  })
})
