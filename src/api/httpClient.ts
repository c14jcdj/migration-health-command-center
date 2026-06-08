import type { ApiClient } from './client'
import { ApiError } from './client'
import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'

// Real API transport. Returns the same raw shapes MockApiClient produces, so it
// is a drop-in swap. Endpoints are assumed REST-ish; adjust paths to match the
// real backend when it exists.
export class HttpApiClient implements ApiClient {
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      throw new ApiError(res.status, `GET ${path} failed with ${res.status}`)
    }
    return res.json() as Promise<T>
  }

  listAccounts(params: AccountListParams = {}): Promise<AccountListResponse> {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.pageSize != null) qs.set('pageSize', String(params.pageSize))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.get<AccountListResponse>(`/accounts${suffix}`)
  }

  getAccount(id: string): Promise<RawAccountBundle> {
    return this.get<RawAccountBundle>(`/accounts/${id}`)
  }
}
