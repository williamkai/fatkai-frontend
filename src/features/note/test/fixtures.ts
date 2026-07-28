import type { NoteListRead, NotePublicListRead, NotePublicRead, NoteRead } from '../types'
import type { ApiResponse, PaginatedData } from '@/core/types'

export function createNoteRead(overrides: Partial<NoteRead> = {}): NoteRead {
  return {
    id: 9,
    title: '測試筆記',
    content: '# 標題\n\n內容',
    tags: ['測試', '筆記'],
    visibility: 'private',
    created_at: '2026-07-24T01:00:00Z',
    updated_at: '2026-07-25T02:00:00Z',
    images: [],
    ...overrides,
  }
}

export function createNoteListRead(overrides: Partial<NoteListRead> = {}): NoteListRead {
  return {
    id: 9,
    title: '測試筆記',
    tags: ['測試'],
    visibility: 'private',
    content_preview: '內容摘要',
    cover_image_url: null,
    created_at: '2026-07-24T01:00:00Z',
    updated_at: '2026-07-25T02:00:00Z',
    ...overrides,
  }
}

export function createPublicNoteRead(overrides: Partial<NotePublicRead> = {}): NotePublicRead {
  return {
    id: 12,
    title: '公開筆記',
    content: '## 公開標題\n\n公開內容',
    tags: ['公開'],
    author_nickname: '威廉',
    created_at: '2026-07-24T01:00:00Z',
    updated_at: '2026-07-25T02:00:00Z',
    images: [],
    ...overrides,
  }
}

export function createPublicNoteListRead(
  overrides: Partial<NotePublicListRead> = {},
): NotePublicListRead {
  return {
    id: 12,
    title: '公開筆記',
    tags: ['公開'],
    visibility: 'public',
    content_preview: '公開摘要',
    cover_image_url: null,
    author_nickname: '威廉',
    created_at: '2026-07-24T01:00:00Z',
    updated_at: '2026-07-25T02:00:00Z',
    ...overrides,
  }
}

export function createNoteListResponse(
  items: NoteListRead[],
): ApiResponse<PaginatedData<NoteListRead>> {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 12,
      total_pages: items.length > 0 ? 1 : 0,
    },
  }
}

export function createPublicNoteListResponse(
  items: NotePublicListRead[],
): ApiResponse<PaginatedData<NotePublicListRead>> {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 12,
      total_pages: items.length > 0 ? 1 : 0,
    },
  }
}
