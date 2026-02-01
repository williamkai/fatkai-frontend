// src/utils/constants.ts
import { UserRole } from './types'

/**
 * 角色顯示名稱對應表
 * Record<UserRole, string> 確保我們不會漏掉任何一個角色的定義
 */
export const ROLE_NAME_MAP: Record<UserRole, string> = {
  [UserRole.APPLICANT]: '申請中會員',
  [UserRole.USER]: '正式會員',
  [UserRole.ADMIN]: '系統管理員',
}
