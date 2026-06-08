import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'

// The data boundary. MockApiClient (local generator) and HttpApiClient (real
// endpoints) both implement this. Swapping implementations requires no changes
// downstream of this interface.
export interface ApiClient {
  listAccounts(params?: AccountListParams): Promise<AccountListResponse>
  getAccount(id: string): Promise<RawAccountBundle>
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}
