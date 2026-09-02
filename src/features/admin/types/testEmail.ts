export interface TestEmailRequest {
  to_email: string
}

export interface TestEmailResult {
  to_email: string
  from_email: string
  provider_message_id: string
  sent_at: string
}
