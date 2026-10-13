/** 對齊後端 app/features/chat/constants.py */
export const CHAT_ROOM_NAME_MAX_LENGTH = 100
/** 對齊後端：密碼上限以 UTF-8 bytes 計（bcrypt 72 bytes），中文一字約 3 bytes，不能用字元數判斷 */
export const CHAT_ROOM_PASSWORD_MAX_BYTES = 72
/**
 * 對齊後端 ChatRoomCreate／ChatRoomUpdate.password 的 min_length（S17：由 4 提高為 8）。
 * 只用在「設定新密碼」的表單；進房輸入密碼不可套用——既有房間可能仍是舊的較短密碼。
 */
export const CHAT_ROOM_PASSWORD_MIN_LENGTH = 8
export const CHAT_DISPLAY_NAME_MAX_LENGTH = 50
export const CHAT_MESSAGE_CONTENT_MAX_LENGTH = 1000

export const CHAT_ROOM_PAGE_SIZE = 12
export const CHAT_MESSAGE_PAGE_SIZE = 100
/** 成員清單每頁筆數（後端 per_page 上限 100） */
export const CHAT_MEMBER_PAGE_SIZE = 20

/** 訊息可編輯的時間窗（分鐘），對齊後端 CHAT_MESSAGE_EDIT_WINDOW_MINUTES；僅用於提前隱藏編輯按鈕，實際仍以後端判斷為準 */
export const CHAT_MESSAGE_EDIT_WINDOW_MINUTES = 60

/** 自訂 WS close code，對齊後端 app/features/chat/constants.py */
export const CHAT_WS_CLOSE_BANNED = 4001
export const CHAT_WS_CLOSE_PASSWORD_INCORRECT = 4002
/** 同一使用者對同一房間密碼錯誤次數過多，暫時鎖定（後端 15 分鐘）；S17 */
export const CHAT_WS_CLOSE_PASSWORD_LOCKED = 4003

/** 送出訊息後等待後端 message_ack 的上限；逾時視為送出失敗並還原輸入（S36） */
export const CHAT_SEND_ACK_TIMEOUT_MS = 10_000
