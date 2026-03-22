import client from './client'
import type { ApiResponse } from '../types/api'
import type { MetricsSnapshot } from '../types/metrics'

export async function getSnapshot(): Promise<MetricsSnapshot> {
  const res = await client.get<ApiResponse<MetricsSnapshot>>('/dashboard/snapshot')
  if (!res.data.data) throw new Error('Failed to get metrics')
  return res.data.data
}
