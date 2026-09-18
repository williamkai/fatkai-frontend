import type { UseBaseListReturn } from '@/composables/useBaseList'
import { dateInviteAPI } from '../api'
import type { InviteListItem, InviteQueryParams } from '../types'

export type UseDateInviteListReturn = UseBaseListReturn<InviteListItem, InviteQueryParams>

export function useDateInviteList(): UseDateInviteListReturn {
  const base = useBaseList<InviteListItem, InviteQueryParams>(dateInviteAPI, {
    page: 1,
    per_page: 20,
  })

  onMounted(() => base.fetchData())

  return base
}
