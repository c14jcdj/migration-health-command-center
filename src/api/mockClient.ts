import type { ApiClient } from './client'
import { ApiError } from './client'
import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'
import { generateRawPortfolio } from '../sim/generator'

export interface MockApiClientOptions {
  seed?: number
  count?: number
  latencyMs?: number
}

// Serves the local synthetic generator as if it were a real API. The raw JSON
// it returns is the same shape a real endpoint will return, so HttpApiClient is
// a drop-in replacement.
export class MockApiClient implements ApiClient {
  private readonly bundles: RawAccountBundle[]
  private readonly latencyMs: number

  constructor(opts: MockApiClientOptions = {}) {
    const { seed = 7, count = 48, latencyMs = 200 } = opts
    this.bundles = generateRawPortfolio(count, seed)
    this.latencyMs = latencyMs
  }

  private delay(): Promise<void> {
    if (this.latencyMs <= 0) return Promise.resolve()
    return new Promise((resolve) => setTimeout(resolve, this.latencyMs))
  }

  async listAccounts(params: AccountListParams = {}): Promise<AccountListResponse> {
    await this.delay()
    const total = this.bundles.length
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? total
    const start = (page - 1) * pageSize
    return {
      data: this.bundles.slice(start, start + pageSize),
      page,
      pageSize,
      total,
    }
  }

  async getAccount(id: string): Promise<RawAccountBundle> {
    await this.delay()
    const found = this.bundles.find((b) => b.account.id === id)
    if (!found) throw new ApiError(404, `account ${id} not found`)
    return found
  }
}
