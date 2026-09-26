import request from '@/core/http/request'
import type {
  CreateImageTransformStyleData,
  GenerationParams,
  ImageTransformModelInventory,
  ImageTransformStyleAdminRead,
  ImageTransformTrialRead,
  UpdateImageTransformStyleData,
} from '../types'

export const adminImageTransformAPI = {
  listStyles: () => {
    return request.get<ImageTransformStyleAdminRead[]>('/v1/admin/image-transform/styles')
  },

  createStyle: (data: CreateImageTransformStyleData) => {
    return request.post<ImageTransformStyleAdminRead>('/v1/admin/image-transform/styles', data)
  },

  updateStyle: (id: number, data: UpdateImageTransformStyleData) => {
    return request.patch<ImageTransformStyleAdminRead>(
      `/v1/admin/image-transform/styles/${id}`,
      data,
    )
  },

  deleteStyle: (id: number) => {
    return request.delete<boolean>(`/v1/admin/image-transform/styles/${id}`)
  },

  listModels: () => {
    return request.get<ImageTransformModelInventory>('/v1/admin/image-transform/models')
  },

  createTrial: (file: File, params: GenerationParams) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('params', JSON.stringify(params))

    return request.post<ImageTransformTrialRead>('/v1/admin/image-transform/trials', formData, {
      timeout: 0,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
