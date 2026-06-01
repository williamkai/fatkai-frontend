import { fileAPI } from '@/features/file/api'

const baseURL = import.meta.env.VITE_API_BASE_URL || ''

export function useNoteUpload() {
  const uploadImage = async (
    file: File,
  ): Promise<{ markdown: string | null; error: string | null }> => {
    try {
      const res = await fileAPI.upload(file, 'note')
      if (res.result && res.data) {
        const rawUrl = res.data.url
        const fullUrl = rawUrl.startsWith('http') ? rawUrl : `${baseURL}${rawUrl}`
        const safeAltText = file.name.replace(/[[\]()]/g, '')
        const markdown = `![${safeAltText}](${fullUrl})\n`
        ElMessage.success('圖片上傳成功')
        return { markdown, error: null }
      } else {
        const msg = res.message || '上傳失敗'
        ElMessage.error(msg)
        return { markdown: null, error: msg }
      }
    } catch (err) {
      console.error('上傳發生錯誤:', err)
      ElMessage.error('圖片上傳發生未預期錯誤')
      return { markdown: null, error: '上傳發生未預期錯誤' }
    }
  }

  return { uploadImage }
}
