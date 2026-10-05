import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type {
  Invitation,
  OverrideCreateData,
  OverrideQueryParams,
  OverrideRead,
  OverrideSummary,
  OverrideUpdateData,
  ProgramPatchData,
  ProgramRead,
  ProgramReplaceData,
  TemplateCreateData,
  TemplateQueryParams,
  TemplateRead,
  TemplateSummary,
  TemplateUpdateData,
  InvitationCreated,
  InvitationPreview,
  InvitationQueryParams,
  MyTraining,
  MyTrainingQuery,
  RelationshipDetail,
  RelationshipQueryParams,
  RelationshipSummary,
  TraineeLogQueryParams,
  TraineeWorkoutSession,
  WorkoutDraft,
  WorkoutDraftQuery,
} from '../types'

/** 邀請 token 一律走 body，不進 URL 與日誌 */
export const coachingInvitationAPI = {
  // 教練端
  create: () => request.post<InvitationCreated>('/v1/coaching/invitations'),
  list: (params: InvitationQueryParams) =>
    request.get<PaginatedData<Invitation>>('/v1/coaching/invitations', { params }),
  revoke: (id: number) => request.post<Invitation>(`/v1/coaching/invitations/${id}/revoke`),
  // 學員端
  preview: (token: string) =>
    request.post<InvitationPreview>('/v1/coaching/invitations/preview', { token }),
  accept: (token: string, consentVersion: number) =>
    request.post<RelationshipDetail>('/v1/coaching/invitations/accept', {
      token,
      consent_version: consentVersion,
    }),
}

export const coachingRelationshipAPI = {
  list: (params: RelationshipQueryParams) =>
    request.get<PaginatedData<RelationshipSummary>>('/v1/coaching/relationships', { params }),
  get: (id: number) => request.get<RelationshipDetail>(`/v1/coaching/relationships/${id}`),
  end: (id: number) => request.post<unknown>(`/v1/coaching/relationships/${id}/end`),
}

export const myTrainingAPI = {
  get: (params?: MyTrainingQuery) =>
    request.get<MyTraining>('/v1/coaching/my-training', { params }),
  getDraft: (params: WorkoutDraftQuery) =>
    request.get<WorkoutDraft>('/v1/coaching/my-training/workout-draft', { params }),
}

/** 教練讀學員的 Workout Log；學員 id 只由指導關係決定 */
export const traineeWorkoutLogAPI = {
  list: (relationshipId: number, params: TraineeLogQueryParams) =>
    request.get<PaginatedData<TraineeWorkoutSession>>(
      `/v1/coaching/relationships/${relationshipId}/workout-logs`,
      { params },
    ),
}

export const trainingTemplateAPI = {
  list: (params: TemplateQueryParams) =>
    request.get<PaginatedData<TemplateSummary>>('/v1/coaching/templates', { params }),
  create: (data: TemplateCreateData) => request.post<TemplateRead>('/v1/coaching/templates', data),
  getById: (id: number) => request.get<TemplateRead>(`/v1/coaching/templates/${id}`),
  update: (id: number, data: TemplateUpdateData) =>
    request.patch<TemplateRead>(`/v1/coaching/templates/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/coaching/templates/${id}`),
}

/** 週期計畫是單例資源：一段關係同時最多一個啟用中的計畫，PUT 建立或整份取代 */
export const trainingProgramAPI = {
  get: (relationshipId: number) =>
    request.get<ProgramRead>(`/v1/coaching/relationships/${relationshipId}/program`),
  replace: (relationshipId: number, data: ProgramReplaceData) =>
    request.put<ProgramRead>(`/v1/coaching/relationships/${relationshipId}/program`, data),
  patch: (relationshipId: number, data: ProgramPatchData) =>
    request.patch<ProgramRead>(`/v1/coaching/relationships/${relationshipId}/program`, data),
  delete: (relationshipId: number) =>
    request.delete<boolean>(`/v1/coaching/relationships/${relationshipId}/program`),
}

export const trainingOverrideAPI = {
  list: (relationshipId: number, params: OverrideQueryParams) =>
    request.get<PaginatedData<OverrideSummary>>(
      `/v1/coaching/relationships/${relationshipId}/overrides`,
      { params },
    ),
  create: (relationshipId: number, data: OverrideCreateData) =>
    request.post<OverrideRead>(`/v1/coaching/relationships/${relationshipId}/overrides`, data),
  getById: (id: number) => request.get<OverrideRead>(`/v1/coaching/overrides/${id}`),
  update: (id: number, data: OverrideUpdateData) =>
    request.patch<OverrideRead>(`/v1/coaching/overrides/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/coaching/overrides/${id}`),
}
