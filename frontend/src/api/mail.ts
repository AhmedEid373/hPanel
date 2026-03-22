import client from './client'
import type { ApiResponse } from '../types/api'
import type { MailDomain, MailAccount, MailForwarder } from '../types/mail'

// Domains
export const getMailDomains = () =>
  client.get<ApiResponse<MailDomain[]>>('/mail/domains').then(r => r.data.data ?? [])

export const getMailDomain = (id: number) =>
  client.get<ApiResponse<MailDomain>>(`/mail/domains/${id}`).then(r => r.data.data!)

export const createMailDomain = (domain: string) =>
  client.post<ApiResponse<MailDomain>>('/mail/domains', { domain }).then(r => r.data.data!)

export const deleteMailDomain = (id: number) =>
  client.delete(`/mail/domains/${id}`)

// Accounts
export const createMailAccount = (domainId: number, data: { username: string; password: string; quota_mb: number }) =>
  client.post<ApiResponse<MailAccount>>(`/mail/domains/${domainId}/accounts`, data).then(r => r.data.data!)

export const updateMailAccount = (domainId: number, accountId: number, data: { password?: string; quota_mb?: number; is_active?: boolean }) =>
  client.put<ApiResponse<MailAccount>>(`/mail/domains/${domainId}/accounts/${accountId}`, data).then(r => r.data.data!)

export const deleteMailAccount = (domainId: number, accountId: number) =>
  client.delete(`/mail/domains/${domainId}/accounts/${accountId}`)

// Forwarders
export const createMailForwarder = (domainId: number, data: { source: string; destination: string }) =>
  client.post<ApiResponse<MailForwarder>>(`/mail/domains/${domainId}/forwarders`, data).then(r => r.data.data!)

export const deleteMailForwarder = (domainId: number, forwarderId: number) =>
  client.delete(`/mail/domains/${domainId}/forwarders/${forwarderId}`)
