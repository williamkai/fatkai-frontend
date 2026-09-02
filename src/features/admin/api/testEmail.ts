import request from '@/core/http/request'
import type { TestEmailRequest, TestEmailResult } from '../types'

export const adminTestEmailAPI = {
  send: (data: TestEmailRequest) => {
    return request.post<TestEmailResult>('/v1/admin/email/test-send', data)
  },
}
