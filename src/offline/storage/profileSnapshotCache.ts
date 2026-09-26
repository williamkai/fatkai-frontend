/**
 * `profile_snapshot`：純讀取快取，存離線計算需要的欄位——BMR/TDEE 用的 4 個
 * （gender／birthday／goalType／calorieOffset），飲食日報表目標熱量對比用的三大營養素比例
 * （proteinRatio／fatRatio／carbsRatio），熱量平衡洞察目標體重進度用的 targetWeightKg，
 * 以及設定頁「基本資料」表單離線優先顯示用的 nickname／purpose。
 * 每次 `GET /v1/users/me` 成功時覆寫，離線時使用最後一次成功取得的值，不判斷衝突、不回寫伺服器。
 */
import type { UserProfile } from '@/features/user/types'

import { offlineDb, type ProfileSnapshotRecord } from '@/offline/storage/db'

/** profile 為 null（理論上不應發生於已登入使用者）時略過，保留既有快取，避免覆蓋成全空值 */
export async function writeProfileSnapshot(
  userUuid: string,
  profile: UserProfile | null,
): Promise<void> {
  if (!profile) return
  const record: ProfileSnapshotRecord = {
    userUuid,
    gender: profile.gender,
    birthday: profile.birthday,
    goalType: profile.goal_type,
    calorieOffset: profile.calorie_offset,
    proteinRatio: profile.protein_ratio,
    fatRatio: profile.fat_ratio,
    carbsRatio: profile.carbs_ratio,
    targetWeightKg: profile.target_weight_kg,
    nickname: profile.nickname,
    purpose: profile.purpose,
  }
  await offlineDb.profileSnapshot.put(record)
}

export async function readProfileSnapshot(userUuid: string): Promise<ProfileSnapshotRecord | null> {
  const record = await offlineDb.profileSnapshot.get(userUuid)
  return record ?? null
}
