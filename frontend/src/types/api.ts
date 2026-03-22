export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  request_id?: string
}
