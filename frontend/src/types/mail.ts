export interface MailDomain {
  id: number
  domain: string
  is_active: boolean
  account_count: number
  accounts: MailAccount[]
  forwarders: MailForwarder[]
  created_at: string
}

export interface MailAccount {
  id: number
  username: string
  email: string
  domain: string
  quota_mb: number
  is_active: boolean
}

export interface MailForwarder {
  id: number
  source: string
  destination: string
}
