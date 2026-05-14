/** 飲食方式預設三大營養素比例（加總 100），對應 PATCH profile 的 carbs／protein／fat ratio */

export type DietMacroPresetId = 'balanced' | 'high_protein' | 'low_carb' | 'keto'

export interface DietMacroPreset {
  id: DietMacroPresetId
  label: string
  description: string
  carbs_ratio: number
  protein_ratio: number
  fat_ratio: number
}

export const DIET_MACRO_PRESETS: readonly DietMacroPreset[] = [
  {
    id: 'balanced',
    label: '均衡',
    description: '一般均衡飲食，適合長期維持',
    carbs_ratio: 50,
    protein_ratio: 20,
    fat_ratio: 30,
  },
  {
    id: 'high_protein',
    label: '高蛋白',
    description: '較高蛋白比例，適合增肌或飽足感需求',
    carbs_ratio: 40,
    protein_ratio: 35,
    fat_ratio: 25,
  },
  {
    id: 'low_carb',
    label: '低碳',
    description: '降低碳水、提高脂肪與蛋白質',
    carbs_ratio: 25,
    protein_ratio: 35,
    fat_ratio: 40,
  },
  {
    id: 'keto',
    label: '生酮取向',
    description: '極低碳水、高脂肪（實際執行請諮詢專業）',
    carbs_ratio: 8,
    protein_ratio: 22,
    fat_ratio: 70,
  },
] as const
