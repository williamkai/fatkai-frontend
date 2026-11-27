import { describe, expect, it } from 'vitest'
import {
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  validateImageUpload,
  validateMediaUpload,
} from './imageUpload'

function createFile(name: string, type: string, size = 1): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('validateImageUpload', () => {
  it.each(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'])(
    '白名單格式放行：%s',
    (type) => {
      expect(validateImageUpload(createFile('a', type))).toBeNull()
    },
  )

  it('file.type 為空字串時放行，交給後端以 magic bytes 判定', () => {
    expect(validateImageUpload(createFile('photo.avif', ''))).toBeNull()
  })

  it('file.type 為空字串仍檢查大小上限', () => {
    expect(validateImageUpload(createFile('photo.avif', '', MAX_IMAGE_SIZE_BYTES + 1))).toBe(
      '圖片大小超過限制（最大 10 MB）',
    )
  })

  it.each(['image/svg+xml', 'image/bmp', 'image/heic', 'application/pdf'])(
    '有值但不在白名單照樣擋：%s',
    (type) => {
      expect(validateImageUpload(createFile('a', type))).toBe(
        '僅支援 JPG／PNG／GIF／WebP／AVIF 圖片',
      )
    },
  )

  it('空白檔案擋下', () => {
    expect(validateImageUpload(createFile('a.avif', 'image/avif', 0))).toBe('不能上傳空白圖片檔案')
  })
})

describe('validateMediaUpload', () => {
  it('image/avif 放行', () => {
    expect(validateMediaUpload(createFile('a.avif', 'image/avif'))).toBeNull()
  })

  it('image/avif 超過圖片上限擋下', () => {
    expect(validateMediaUpload(createFile('a.avif', 'image/avif', MAX_IMAGE_SIZE_BYTES + 1))).toBe(
      '圖片大小超過限制（最大 10 MB）',
    )
  })

  it('file.type 為空字串時放行，只用影片上限擋超大檔案', () => {
    expect(validateMediaUpload(createFile('a.avif', ''))).toBeNull()
    expect(validateMediaUpload(createFile('a.avif', '', MAX_VIDEO_SIZE_BYTES + 1))).toBe(
      '檔案大小超過限制（最大 200 MB）',
    )
  })

  it('有值但不在白名單照樣擋', () => {
    expect(validateMediaUpload(createFile('a.mov', 'video/quicktime'))).toBe(
      '僅支援圖片：JPG/PNG/GIF/WebP/AVIF；影片：MP4/WebM',
    )
  })
})
