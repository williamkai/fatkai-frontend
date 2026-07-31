/**
 * `profile_snapshot`：純讀取快取，只存離線 BMR/TDEE 計算需要的 4 個欄位
 * （gender／birthday／goalType／calorieOffset）。每次 `GET /v1/users/me` 成功時覆寫，
 * 離線時使用最後一次成功取得的值，不判斷衝突、不回寫伺服器。
 */
import type { UserProfile } from '@/features/user/types'

import { offlineDb, type ProfileSnapshotRecord } from './db'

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
  }
  await offlineDb.profileSnapshot.put(record)
}

export async function readProfileSnapshot(userUuid: string): Promise<ProfileSnapshotRecord | null> {
  const record = await offlineDb.profileSnapshot.get(userUuid)
  return record ?? null
}
