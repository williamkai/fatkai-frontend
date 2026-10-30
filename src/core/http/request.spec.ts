import type {
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import type { RefreshPayload, UserInfo } from '@/features/auth/types'

type ResponseErrorHandler = (error: AxiosError<ApiResponse>) => Promise<AxiosResponse>
type ResponseSuccessHandler = (response: AxiosResponse) => AxiosResponse
type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean }
type RequestModule = typeof import('./request')

const mocks = vi.hoisted(() => {
  const responseUse = vi.fn((fulfilled: unknown, rejected: unknown) => {
    void fulfilled
    void rejected
    return 0
  })
  const service = Object.assign(
    vi.fn((config: unknown): Promise<unknown> => {
      void config
      return Promise.resolve()
    }),
    {
      delete: vi.fn(),
      get: vi.fn(),
      interceptors: {
        response: {
          use: responseUse,
        },
      },
      patch: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
    },
  )
  const authTransport = {
    post: vi.fn((url: unknown, data: unknown): Promise<unknown> => {
      void url
      void data
      return Promise.resolve()
    }),
  }

  return {
    authTransport,
    axiosCreate: vi.fn((config: unknown): unknown => {
      void config
      return service
    }),
    handleError: vi.fn((error: unknown) => {
      void error
      return true
    }),
    responseUse,
    service,
  }
})

vi.mock('axios', () => ({
  default: {
    create: mocks.axiosCreate,
  },
}))

vi.mock('./handlingErrors', () => ({
  handleError: mocks.handleError,
}))

interface Deferred<T> {
  promise: Promise<T>
  reject: (reason?: unknown) => void
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let reject: (reason?: unknown) => void = () => undefined
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    reject = rejectPromise
    resolve = resolvePromise
  })
  return { promise, reject, resolve }
}

function createRequestConfig(url: string): RetryConfig {
  return {
    headers: {
      Authorization: 'Bearer stale-token',
      'Content-Type': 'application/json',
    },
    url,
  } as unknown as RetryConfig
}

function createApiError(code: string, config: RetryConfig, status = 401): AxiosError<ApiResponse> {
  return {
    config,
    isAxiosError: true,
    message: code,
    name: 'AxiosError',
    response: {
      config,
      data: {
        code,
        data: null,
        message: `${code} message`,
        result: false,
      },
      headers: {},
      status,
      statusText: 'Error',
    },
    toJSON: () => ({}),
  } as unknown as AxiosError<ApiResponse>
}

function createAxiosResponse<T>(data: T): AxiosResponse<T> {
  return {
    config: createRequestConfig('/test-response'),
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  }
}

function getResponseErrorHandler(): ResponseErrorHandler {
  const handler = mocks.responseUse.mock.calls[0]?.[1]
  if (typeof handler !== 'function') {
    throw new Error('Response error interceptor was not registered')
  }
  return handler as ResponseErrorHandler
}

function getResponseSuccessHandler(): ResponseSuccessHandler {
  const handler = mocks.responseUse.mock.calls[0]?.[0]
  if (typeof handler !== 'function') {
    throw new Error('Response success interceptor was not registered')
  }
  return handler as ResponseSuccessHandler
}

const refreshedUser: UserInfo = {
  id: 7,
  user_uuid: 'user-7',
  username: 'updated-user',
  nickname: '更新後使用者',
  role_name: 'user',
  gender: 'female',
  active_modules: ['NOTE', 'FILES'],
}

const refreshPayload: RefreshPayload = {
  user: refreshedUser,
}

describe('core HTTP request', () => {
  let request: RequestModule['default']

  beforeEach(async () => {
    // 跨分頁換證互斥會在 localStorage 記錄最近一次換證時間；每個案例都要從乾淨狀態開始
    localStorage.clear()
    vi.resetAllMocks()
    mocks.handleError.mockReturnValue(true)
    mocks.axiosCreate.mockReturnValueOnce(mocks.service).mockReturnValueOnce(mocks.authTransport)
    vi.resetModules()
    request = (await import('./request')).default
  })

  it('主請求與 refresh transport 都使用 Cookie，且不設定 Authorization', () => {
    expect(mocks.axiosCreate).toHaveBeenCalledTimes(2)

    const serviceConfig = mocks.axiosCreate.mock.calls[0]?.[0] as AxiosRequestConfig | undefined
    const authConfig = mocks.axiosCreate.mock.calls[1]?.[0] as AxiosRequestConfig | undefined

    expect(serviceConfig).toMatchObject({
      timeout: 10000,
      withCredentials: true,
    })
    expect(authConfig).toMatchObject({
      timeout: 10000,
      withCredentials: true,
    })
    expect(serviceConfig?.headers).not.toHaveProperty('Authorization')
    expect(authConfig?.headers).not.toHaveProperty('Authorization')
  })

  it('成功攔截器原樣回傳 Axios response', () => {
    const response = createAxiosResponse<ApiResponse<string>>({
      data: 'ok',
      result: true,
    })

    expect(getResponseSuccessHandler()(response)).toBe(response)
  })

  describe('跨分頁換證互斥', () => {
    const LAST_REFRESH_KEY = 'william-last-token-refresh-at'

    it('別的分頁剛換證成功：不再呼叫 /refresh（舊 JTI 已被用掉會被判失效而登出），直接重送原請求', async () => {
      localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()))
      const retryResponse = createAxiosResponse<ApiResponse>({ data: null, result: true })
      const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
      const onAuthFail = vi.fn<() => void>()
      mocks.service.mockResolvedValue(retryResponse)
      request.setAuthHandlers({ onAuthFail, onRefreshSuccess })
      const config = createRequestConfig('/v1/private/other-tab-refreshed')

      await expect(
        getResponseErrorHandler()(createApiError('AUTH_TOKEN_EXPIRED', config)),
      ).resolves.toBe(retryResponse)

      expect(mocks.authTransport.post).not.toHaveBeenCalled()
      expect(mocks.service).toHaveBeenCalledTimes(1)
      expect(onRefreshSuccess).not.toHaveBeenCalled()
      expect(onAuthFail).not.toHaveBeenCalled()
    })

    it('換證時間已超過界線（真的又過期）：照常換證', async () => {
      localStorage.setItem(LAST_REFRESH_KEY, String(Date.now() - 60_000))
      const retryResponse = createAxiosResponse<ApiResponse>({ data: null, result: true })
      const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
      mocks.authTransport.post.mockResolvedValueOnce(
        createAxiosResponse<ApiResponse<RefreshPayload>>({ data: refreshPayload, result: true }),
      )
      mocks.service.mockResolvedValue(retryResponse)
      request.setAuthHandlers({ onAuthFail: vi.fn(), onRefreshSuccess })

      await getResponseErrorHandler()(
        createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/stale')),
      )

      expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
      expect(onRefreshSuccess).toHaveBeenCalledWith(refreshPayload)
    })

    it('換證成功後記錄時間，讓排在後面的分頁看得到', async () => {
      mocks.authTransport.post.mockResolvedValueOnce(
        createAxiosResponse<ApiResponse<RefreshPayload>>({ data: refreshPayload, result: true }),
      )
      mocks.service.mockResolvedValue(
        createAxiosResponse<ApiResponse>({ data: null, result: true }),
      )
      request.setAuthHandlers({ onAuthFail: vi.fn(), onRefreshSuccess: vi.fn() })
      const before = Date.now()

      await getResponseErrorHandler()(
        createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/mark')),
      )

      expect(Number(localStorage.getItem(LAST_REFRESH_KEY))).toBeGreaterThanOrEqual(before)
    })

    it('換證失敗（401）不記錄時間，後到的分頁仍會自己判斷', async () => {
      mocks.authTransport.post.mockRejectedValueOnce(
        createApiError('AUTH_FAILED', createRequestConfig('/v1/auth/refresh'), 401),
      )
      mocks.service.mockResolvedValue(
        createAxiosResponse<ApiResponse>({ data: null, result: true }),
      )
      request.setAuthHandlers({ onAuthFail: vi.fn(), onRefreshSuccess: vi.fn() })

      await getResponseErrorHandler()(
        createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/failed')),
      ).catch(() => undefined)

      expect(localStorage.getItem(LAST_REFRESH_KEY)).toBeNull()
    })
  })

  describe('refreshSession 協調入口', () => {
    const LAST_REFRESH_KEY = 'william-last-token-refresh-at'

    it('並行呼叫共用同一次換證，成功後記錄時間並回傳新憑證', async () => {
      mocks.authTransport.post.mockResolvedValueOnce(
        createAxiosResponse<ApiResponse<RefreshPayload>>({ data: refreshPayload, result: true }),
      )

      const [a, b] = await Promise.all([request.refreshSession(), request.refreshSession()])

      expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
      expect(a).toEqual(refreshPayload)
      expect(b).toEqual(refreshPayload)
      expect(localStorage.getItem(LAST_REFRESH_KEY)).not.toBeNull()
    })

    it('別的分頁剛換證成功時不呼叫 /refresh 並回傳 null', async () => {
      localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()))

      await expect(request.refreshSession()).resolves.toBeNull()

      expect(mocks.authTransport.post).not.toHaveBeenCalled()
    })

    it('換證失敗直接拋出且不觸發登出，之後可再次換證', async () => {
      const onAuthFail = vi.fn<() => void>()
      request.setAuthHandlers({ onAuthFail, onRefreshSuccess: vi.fn() })
      mocks.authTransport.post.mockRejectedValueOnce(new Error('boom'))

      await expect(request.refreshSession()).rejects.toThrow('boom')
      expect(onAuthFail).not.toHaveBeenCalled()

      mocks.authTransport.post.mockResolvedValueOnce(
        createAxiosResponse<ApiResponse<RefreshPayload>>({ data: refreshPayload, result: true }),
      )
      await expect(request.refreshSession()).resolves.toEqual(refreshPayload)
    })
  })

  it('並行過期請求只換證一次，更新 user 後清除舊 Authorization 並重試全部請求', async () => {
    const refreshResponse = createDeferred<AxiosResponse<ApiResponse<RefreshPayload>>>()
    const retryResponse = createAxiosResponse<ApiResponse>({
      data: null,
      result: true,
    })
    let sessionUser: UserInfo | null = null
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>((data) => {
      sessionUser = data.user
    })
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post.mockReturnValueOnce(refreshResponse.promise)
    mocks.service.mockResolvedValue(retryResponse)
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })
    const handleResponseError = getResponseErrorHandler()
    const firstConfig = createRequestConfig('/v1/private/first')
    const secondConfig = createRequestConfig('/v1/private/second')

    const firstRequest = handleResponseError(createApiError('AUTH_TOKEN_EXPIRED', firstConfig))
    const secondRequest = handleResponseError(createApiError('AUTH_TOKEN_EXPIRED', secondConfig))

    expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
    expect(mocks.authTransport.post).toHaveBeenCalledWith('/v1/auth/refresh', {})

    refreshResponse.resolve(
      createAxiosResponse<ApiResponse<RefreshPayload>>({
        data: refreshPayload,
        result: true,
      }),
    )
    await expect(Promise.all([firstRequest, secondRequest])).resolves.toEqual([
      retryResponse,
      retryResponse,
    ])

    expect(onRefreshSuccess).toHaveBeenCalledTimes(1)
    expect(onRefreshSuccess).toHaveBeenCalledWith(refreshPayload)
    expect(sessionUser).toEqual(refreshedUser)
    expect(onAuthFail).not.toHaveBeenCalled()
    expect(mocks.service).toHaveBeenCalledTimes(2)
    expect(onRefreshSuccess.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.service.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY,
    )

    const retriedConfigs = mocks.service.mock.calls.map(([config]) => config as RetryConfig)
    expect(retriedConfigs.map(({ url }) => url)).toEqual([
      '/v1/private/second',
      '/v1/private/first',
    ])
    retriedConfigs.forEach((config) => {
      expect(config._retry).toBe(true)
      expect(config.headers).not.toHaveProperty('Authorization')
    })
  })

  it('換證失敗時拒絕整個 queue、只清一次 session，且相同請求不會再次換證', async () => {
    const refreshResponse = createDeferred<AxiosResponse<ApiResponse<RefreshPayload>>>()
    const refreshError = new Error('Refresh unavailable')
    const logoutResponse = createAxiosResponse<ApiResponse>({
      data: null,
      result: true,
    })
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post
      .mockReturnValueOnce(refreshResponse.promise)
      .mockResolvedValueOnce(logoutResponse)
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })
    const handleResponseError = getResponseErrorHandler()
    const firstError = createApiError(
      'AUTH_TOKEN_EXPIRED',
      createRequestConfig('/v1/private/first'),
    )
    const secondError = createApiError(
      'AUTH_TOKEN_EXPIRED',
      createRequestConfig('/v1/private/second'),
    )

    const firstRequest = handleResponseError(firstError)
    const secondRequest = handleResponseError(secondError)
    const settledRequests = Promise.allSettled([firstRequest, secondRequest])
    refreshResponse.reject(refreshError)

    const results = await settledRequests
    for (const result of results) {
      expect(result.status).toBe('rejected')
      const reason = (result as PromiseRejectedResult).reason
      // 換證失敗統一包成已處理的 AppError，而非原始錯誤
      expect(reason).toMatchObject({ code: 'AUTH_REFRESH_FAILED', handled: true, status: 401 })
    }
    expect(mocks.authTransport.post).toHaveBeenCalledTimes(2)
    expect(mocks.authTransport.post).toHaveBeenNthCalledWith(1, '/v1/auth/refresh', {})
    expect(mocks.authTransport.post).toHaveBeenNthCalledWith(2, '/v1/auth/logout', {})
    expect(onAuthFail).toHaveBeenCalledTimes(1)
    expect(onRefreshSuccess).not.toHaveBeenCalled()
    expect(mocks.service).not.toHaveBeenCalled()

    // firstError.config._retry 在第一輪已被原地標成 true（同一個請求真的被重試過一次，
    // 而不是新的一次請求）；這裡模擬「重試後的那個請求也收到 AUTH_TOKEN_EXPIRED」——不會
    // 再打一次 /v1/auth/refresh（見上面「不會再次換證」），但必須強制清一次
    // session，不能落到通用 handleError 靜默處理掉。
    await expect(handleResponseError(firstError)).rejects.toMatchObject({
      code: 'AUTH_TOKEN_EXPIRED',
      handled: true,
      status: 401,
    })
    expect(mocks.authTransport.post).toHaveBeenCalledTimes(3)
    expect(mocks.authTransport.post).toHaveBeenNthCalledWith(3, '/v1/auth/logout', {})
    expect(onAuthFail).toHaveBeenCalledTimes(2)
    expect(mocks.handleError).not.toHaveBeenCalled()
  })

  it('換證失敗後等待登出期間才進來的過期請求不會永久懸掛，會被拒絕', async () => {
    const refreshResponse = createDeferred<AxiosResponse<ApiResponse<RefreshPayload>>>()
    const logoutResponse = createDeferred<AxiosResponse<ApiResponse>>()
    mocks.authTransport.post
      .mockReturnValueOnce(refreshResponse.promise)
      .mockReturnValueOnce(logoutResponse.promise)
    request.setAuthHandlers({ onAuthFail: vi.fn(), onRefreshSuccess: vi.fn() })
    const handleResponseError = getResponseErrorHandler()

    const first = handleResponseError(
      createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/first')),
    )
    const firstSettled = Promise.allSettled([first])
    refreshResponse.reject(new Error('Refresh unavailable'))
    await vi.waitFor(() => expect(mocks.authTransport.post).toHaveBeenCalledTimes(2))

    // 此時正在等 logout／onAuthFail，isRefreshing 仍為 true；新的過期請求會被推入佇列
    const late = handleResponseError(
      createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/late')),
    )
    const lateSettled = Promise.allSettled([late])
    logoutResponse.resolve(createAxiosResponse<ApiResponse>({ data: null, result: true }))

    const [lateResult] = await Promise.race([
      lateSettled,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('late request hung')), 500),
      ),
    ])
    expect(lateResult.status).toBe('rejected')
    await firstSettled
  })

  describe('換證遇到暫時性失敗（5xx／網路錯誤）不強制登出', () => {
    function createRefreshFailure(status: number | null): AxiosError<ApiResponse> {
      if (status === null) {
        return {
          isAxiosError: true,
          message: 'Network Error',
          name: 'AxiosError',
          toJSON: () => ({}),
        } as unknown as AxiosError<ApiResponse>
      }
      return createApiError('SYS_UNAVAILABLE', createRequestConfig('/v1/auth/refresh'), status)
    }

    it.each([429, 500, 503, null] as const)(
      'refresh 回 %s：拒絕請求與 queue，但不呼叫 logout、不觸發 onAuthFail，舊 refresh token 留待下次重試',
      async (status) => {
        const onAuthFail = vi.fn<() => void>()
        request.setAuthHandlers({ onAuthFail, onRefreshSuccess: vi.fn() })
        mocks.authTransport.post.mockRejectedValueOnce(createRefreshFailure(status))
        mocks.handleError.mockReturnValueOnce(true)
        const handleResponseError = getResponseErrorHandler()

        await expect(
          handleResponseError(
            createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/first')),
          ),
        ).rejects.toMatchObject({
          code: status === null ? 'UNKNOWN' : 'SYS_UNAVAILABLE',
          handled: true,
          status: status ?? 0,
        })

        expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
        expect(mocks.authTransport.post).toHaveBeenCalledWith('/v1/auth/refresh', {})
        expect(onAuthFail).not.toHaveBeenCalled()
        expect(mocks.service).not.toHaveBeenCalled()
      },
    )

    it('暫時性失敗後 isRefreshing 會重置：下一次 AUTH_TOKEN_EXPIRED 可以再次換證並成功重送', async () => {
      const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
      request.setAuthHandlers({ onAuthFail: vi.fn(), onRefreshSuccess })
      mocks.authTransport.post
        .mockRejectedValueOnce(createRefreshFailure(503))
        .mockResolvedValueOnce(
          createAxiosResponse<ApiResponse<RefreshPayload>>({
            code: 'OK',
            data: refreshPayload,
            message: 'ok',
            result: true,
          }),
        )
      mocks.service.mockResolvedValueOnce(createAxiosResponse({ result: true }))
      const handleResponseError = getResponseErrorHandler()

      await expect(
        handleResponseError(
          createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/first')),
        ),
      ).rejects.toBeDefined()
      await handleResponseError(
        createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/second')),
      )

      expect(onRefreshSuccess).toHaveBeenCalledWith(refreshPayload)
      expect(mocks.service).toHaveBeenCalledTimes(1)
    })

    it('refresh 回 401（憑證確實失效）仍要清 session 並導回登入', async () => {
      const onAuthFail = vi.fn<() => void>()
      request.setAuthHandlers({ onAuthFail, onRefreshSuccess: vi.fn() })
      mocks.authTransport.post
        .mockRejectedValueOnce(createRefreshFailure(401))
        .mockResolvedValueOnce(createAxiosResponse<ApiResponse>({ data: null, result: true }))
      const handleResponseError = getResponseErrorHandler()

      await expect(
        handleResponseError(
          createApiError('AUTH_TOKEN_EXPIRED', createRequestConfig('/v1/private/first')),
        ),
      ).rejects.toBeDefined()

      expect(mocks.authTransport.post).toHaveBeenNthCalledWith(2, '/v1/auth/logout', {})
      expect(onAuthFail).toHaveBeenCalledTimes(1)
    })
  })

  it('refresh 回傳 result false 時視為換證失敗，不更新 user 或重送受保護請求', async () => {
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    const semanticFailure: ApiResponse<RefreshPayload | null> = {
      code: 'AUTH_REFRESH_REJECTED',
      data: null,
      message: 'Refresh cookie 已失效',
      result: false,
    }
    mocks.authTransport.post
      .mockResolvedValueOnce(createAxiosResponse(semanticFailure))
      .mockResolvedValueOnce(
        createAxiosResponse<ApiResponse<null>>({
          data: null,
          result: true,
        }),
      )
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })

    // 後端從不回傳 status_code 欄位，fallback status 改讀原始請求的 HTTP status（此處故意設為 403
    // 以驗證確實讀自 error.response.status，而非硬編碼的 401 預設值）。
    await expect(
      getResponseErrorHandler()(
        createApiError(
          'AUTH_TOKEN_EXPIRED',
          createRequestConfig('/v1/private/semantic-refresh-failure'),
          403,
        ),
      ),
    ).rejects.toMatchObject({
      code: 'AUTH_REFRESH_REJECTED',
      handled: true,
      message: 'Refresh cookie 已失效',
      status: 403,
    })

    expect(onRefreshSuccess).not.toHaveBeenCalled()
    expect(onAuthFail).toHaveBeenCalledTimes(1)
    expect(mocks.service).not.toHaveBeenCalled()
    expect(mocks.authTransport.post).toHaveBeenNthCalledWith(2, '/v1/auth/logout', {})
  })

  it('重試過一次（_retry 已為 true）仍收到 AUTH_TOKEN_EXPIRED：強制清除 session 並導回登入，不落入靜默處理', async () => {
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post.mockResolvedValue(
      createAxiosResponse<ApiResponse<null>>({
        data: null,
        result: true,
      }),
    )
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })
    const retriedConfig: RetryConfig = {
      ...createRequestConfig('/v1/private/already-retried'),
      _retry: true,
    }

    await expect(
      getResponseErrorHandler()(createApiError('AUTH_TOKEN_EXPIRED', retriedConfig)),
    ).rejects.toMatchObject({
      code: 'AUTH_TOKEN_EXPIRED',
      handled: true,
      status: 401,
    })

    // 不能再打一次 /v1/auth/refresh（isRefreshing 分支只給 !config._retry 的請求走）；
    // 應直接走跟 AUTH_FAILED 一致的強制登出路徑。
    expect(mocks.authTransport.post).toHaveBeenCalledWith('/v1/auth/logout', {})
    expect(onAuthFail).toHaveBeenCalledTimes(1)
    expect(onRefreshSuccess).not.toHaveBeenCalled()
    expect(mocks.handleError).not.toHaveBeenCalled()
  })

  it('後端從不拋出的 AUTH_TOKEN_INVALID 不再有專屬強制登出分支，走一般錯誤處理', async () => {
    const onAuthFail = vi.fn<() => void>()
    request.setAuthHandlers({
      onAuthFail,
      onRefreshSuccess: vi.fn<(data: RefreshPayload) => void>(),
    })

    await getResponseErrorHandler()(
      createApiError('AUTH_TOKEN_INVALID', createRequestConfig('/v1/private/legacy')),
    ).catch(() => undefined)

    expect(mocks.authTransport.post).not.toHaveBeenCalledWith('/v1/auth/logout', {})
    expect(onAuthFail).not.toHaveBeenCalled()
  })

  it('同一波並行認證失效共用一次 logout，完成後新 session 仍能再次清除', async () => {
    const firstLogout = createDeferred<AxiosResponse<ApiResponse<null>>>()
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post.mockReturnValueOnce(firstLogout.promise).mockResolvedValue(
      createAxiosResponse<ApiResponse<null>>({
        data: null,
        result: true,
      }),
    )
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })
    const handleResponseError = getResponseErrorHandler()

    const first = handleResponseError(
      createApiError('AUTH_FAILED', createRequestConfig('/v1/private/first')),
    )
    const concurrent = handleResponseError(
      createApiError('AUTH_FAILED', createRequestConfig('/v1/private/concurrent')),
    )

    expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
    firstLogout.resolve(
      createAxiosResponse<ApiResponse<null>>({
        data: null,
        result: true,
      }),
    )
    await expect(Promise.allSettled([first, concurrent])).resolves.toEqual([
      expect.objectContaining({ status: 'rejected' }),
      expect.objectContaining({ status: 'rejected' }),
    ])
    expect(onAuthFail).toHaveBeenCalledTimes(1)

    await expect(
      handleResponseError(
        createApiError('AUTH_FAILED', createRequestConfig('/v1/private/new-session')),
      ),
    ).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      handled: true,
      status: 401,
    })
    expect(mocks.authTransport.post).toHaveBeenCalledTimes(2)
    expect(onAuthFail).toHaveBeenCalledTimes(2)
  })

  it('logout transport 失敗時仍清除前端 session，並記錄可診斷警告', async () => {
    const logoutError = new Error('Logout endpoint unavailable')
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post.mockRejectedValueOnce(logoutError)
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })

    await expect(
      getResponseErrorHandler()(
        createApiError('AUTH_FAILED', createRequestConfig('/v1/private/profile')),
      ),
    ).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      handled: true,
      status: 401,
    })

    expect(onAuthFail).toHaveBeenCalledTimes(1)
    expect(warnSpy).toHaveBeenCalledWith(
      '[request] 清除失效的伺服器 session 失敗，仍繼續清除前端 session',
      logoutError,
    )
    warnSpy.mockRestore()
  })

  it.each([
    '/v1/auth/login',
    'https://api.example.test/v1/users/register',
    '/prefix/v1/auth/complete-registration',
    '/v1/auth/resend-verification',
    '/v1/auth/google/callback',
    '/v1/date-invites/guest/view',
    '/v1/date-invites/guest/response',
    '/v1/date-invites/guest/rsvp',
  ])('預期的認證業務端點回 AUTH_FAILED 時不清除既有 session：%s', async (url) => {
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    const error = createApiError('AUTH_FAILED', createRequestConfig(url))
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })

    await expect(getResponseErrorHandler()(error)).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      handled: true,
      status: 401,
    })
    expect(onAuthFail).not.toHaveBeenCalled()
    expect(mocks.authTransport.post).not.toHaveBeenCalled()
    expect(mocks.handleError).toHaveBeenCalledWith(error)
  })

  it('AUTH_FAILED 非 401 或 URL 不可解析時依一般錯誤流程處理', async () => {
    const nonUnauthorized = createApiError(
      'AUTH_FAILED',
      createRequestConfig('/v1/private/profile'),
      403,
    )
    const malformedAbsoluteUrl = createApiError('AUTH_FAILED', createRequestConfig('http://['))
    const onRefreshSuccess = vi.fn<(data: RefreshPayload) => void>()
    const onAuthFail = vi.fn<() => void>()
    mocks.authTransport.post.mockResolvedValue(
      createAxiosResponse<ApiResponse<null>>({
        data: null,
        result: true,
      }),
    )
    request.setAuthHandlers({ onAuthFail, onRefreshSuccess })

    await expect(getResponseErrorHandler()(nonUnauthorized)).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      status: 403,
    })
    await expect(getResponseErrorHandler()(malformedAbsoluteUrl)).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      status: 401,
    })

    expect(mocks.handleError).toHaveBeenCalledWith(nonUnauthorized)
    expect(onAuthFail).toHaveBeenCalledTimes(1)
    expect(mocks.authTransport.post).toHaveBeenCalledTimes(1)
  })

  it('非 refresh 錯誤委派 handleError，並保留其 handled 結果', async () => {
    const error = createApiError(
      'BIZ_RULE_VIOLATION',
      createRequestConfig('/v1/private/action'),
      422,
    )
    mocks.handleError.mockReturnValue(false)

    await expect(getResponseErrorHandler()(error)).rejects.toMatchObject({
      code: 'BIZ_RULE_VIOLATION',
      handled: false,
      message: 'BIZ_RULE_VIOLATION message',
      status: 422,
    })
    expect(mocks.handleError).toHaveBeenCalledTimes(1)
    expect(mocks.handleError).toHaveBeenCalledWith(error)
    expect(mocks.authTransport.post).not.toHaveBeenCalled()
  })

  it('沒有 request config 或 response 時保留原錯誤與安全預設欄位', async () => {
    const missingConfig = createApiError('UNKNOWN', createRequestConfig('/v1/private/no-config'))
    missingConfig.config = undefined
    const networkError = {
      config: createRequestConfig('/v1/private/network'),
      isAxiosError: true,
      message: 'Network Error',
      name: 'AxiosError',
      toJSON: () => ({}),
    } as unknown as AxiosError<ApiResponse>
    mocks.handleError.mockReturnValue(false)

    await expect(getResponseErrorHandler()(missingConfig)).rejects.toBe(missingConfig)
    await expect(getResponseErrorHandler()(networkError)).rejects.toMatchObject({
      code: 'UNKNOWN',
      handled: false,
      message: 'Network Error',
      status: 0,
    })
    expect(mocks.handleError).toHaveBeenCalledWith(networkError)
  })

  it('五種 HTTP method wrapper 傳遞參數並只回傳 ApiResponse body', async () => {
    const responseBody: ApiResponse<{ id: number }> = {
      data: { id: 9 },
      result: true,
    }
    const axiosResponse = createAxiosResponse(responseBody)
    const config: AxiosRequestConfig = {
      params: { page: 2 },
    }
    mocks.service.get.mockResolvedValueOnce(axiosResponse)
    mocks.service.post.mockResolvedValueOnce(axiosResponse)
    mocks.service.put.mockResolvedValueOnce(axiosResponse)
    mocks.service.patch.mockResolvedValueOnce(axiosResponse)
    mocks.service.delete.mockResolvedValueOnce(axiosResponse)

    await expect(request.get('/items', config)).resolves.toBe(responseBody)
    await expect(request.post('/items', { name: 'new' }, config)).resolves.toBe(responseBody)
    await expect(request.put('/items/9', { name: 'put' }, config)).resolves.toBe(responseBody)
    await expect(request.patch('/items/9', { name: 'patch' }, config)).resolves.toBe(responseBody)
    await expect(request.delete('/items/9', config)).resolves.toBe(responseBody)

    expect(mocks.service.get).toHaveBeenCalledWith('/items', config)
    expect(mocks.service.post).toHaveBeenCalledWith('/items', { name: 'new' }, config)
    expect(mocks.service.put).toHaveBeenCalledWith('/items/9', { name: 'put' }, config)
    expect(mocks.service.patch).toHaveBeenCalledWith('/items/9', { name: 'patch' }, config)
    expect(mocks.service.delete).toHaveBeenCalledWith('/items/9', config)
  })
})
