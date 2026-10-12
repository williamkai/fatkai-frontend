import type { FormRules } from 'element-plus'

/** 對齊 UserCreate；密碼上限以 UTF-8 bytes 計算。 */
export function createRegistrationRules(password: () => string): FormRules {
  return {
    username: [
      { required: true, message: '請輸入帳號', trigger: 'blur' },
      { min: 3, max: 50, message: '帳號長度需為 3～50 個字元', trigger: 'blur' },
    ],
    email: [
      { required: true, message: '請輸入 Email', trigger: 'blur' },
      { type: 'email', message: '請輸入有效的 Email 格式', trigger: ['blur', 'change'] },
      { max: 100, message: 'Email 最多 100 個字元', trigger: 'blur' },
    ],
    password: [
      { required: true, message: '請輸入密碼', trigger: 'blur' },
      { min: 8, message: '密碼長度至少需要 8 個字元', trigger: 'blur' },
      {
        validator: (_rule: unknown, value: string, callback: (e?: Error) => void): void => {
          if (!value) return callback()
          if (new TextEncoder().encode(value).length > 72)
            return callback(new Error('密碼最多 72 bytes，中文字元會占用多個 bytes'))
          if (!/[A-Z]/.test(value)) return callback(new Error('密碼需包含至少一個大寫字母'))
          if (!/[a-z]/.test(value)) return callback(new Error('密碼需包含至少一個小寫字母'))
          if (!/[0-9]/.test(value)) return callback(new Error('密碼需包含至少一個數字'))
          callback()
        },
        trigger: 'blur',
      },
    ],
    confirmPassword: [
      {
        required: true,
        trigger: 'blur',
        validator: (_rule: unknown, value: string, callback: (e?: Error) => void): void => {
          if (!value) return callback(new Error('請再次輸入密碼'))
          if (value !== password()) return callback(new Error('兩次輸入的密碼不一致！'))
          callback()
        },
      },
    ],
  }
}
