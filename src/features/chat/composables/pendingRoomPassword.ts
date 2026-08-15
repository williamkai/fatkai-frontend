/**
 * 聊天室列表點擊私人房間時，先在列表頁彈窗收密碼，再連同房號一起導頁進聊天室。
 * 只暫存在記憶體（非 ref、不進 store），避免密碼進入網址或被畫面重新渲染保留；
 * 詳情頁 useChatRoom 的 onMounted 讀取一次後立刻清空，讀不到（例如直接輸入網址進房）就照舊走密碼輸入流程。
 */
let pending: { roomId: number; password: string } | null = null

export function setPendingRoomPassword(roomId: number, password: string): void {
  pending = { roomId, password }
}

export function consumePendingRoomPassword(roomId: number): string | undefined {
  if (pending?.roomId !== roomId) return undefined
  const { password } = pending
  pending = null
  return password
}
