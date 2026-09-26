import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { ImageTransformParamsForm, ImageTransformRead } from '../types'

/** 「用相同設定再轉一次」帶回上傳表單的設定 */
export interface ImageTransformPreset {
  styleId: number
  params: ImageTransformParamsForm
}

/** 卡片與詳情顯示的風格名稱：試跑顯示「試跑」，風格已不存在時顯示「未知風格」 */
export function getJobStyleLabel(job: ImageTransformRead): string {
  if (job.is_trial) return '試跑'
  return job.style?.name ?? '未知風格'
}

/** 由已完成的 Job 組出首頁 query；試跑、沒有風格或舊資料（params 為 null）無法重現，回傳 null */
export function buildPresetQuery(job: ImageTransformRead): LocationQueryRaw | null {
  if (job.is_trial || !job.style || !job.params) return null
  return {
    style_id: String(job.style.id),
    strength: String(job.params.strength),
    steps: String(job.params.steps),
    guidance_scale: String(job.params.guidance_scale),
    seed: String(job.params.seed),
  }
}

function toNumber(value: LocationQuery[string] | undefined): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 解析首頁 query；缺欄位或格式不對就忽略整組設定（回傳 null），seed 可省略 */
export function parsePresetQuery(query: LocationQuery): ImageTransformPreset | null {
  const styleId = toNumber(query.style_id)
  const strength = toNumber(query.strength)
  const steps = toNumber(query.steps)
  const guidanceScale = toNumber(query.guidance_scale)
  if (styleId === null || strength === null || steps === null || guidanceScale === null) {
    return null
  }
  const seed = toNumber(query.seed)
  return {
    styleId,
    params: {
      strength,
      steps,
      guidance_scale: guidanceScale,
      seed: seed !== null && Number.isInteger(seed) ? seed : null,
    },
  }
}
