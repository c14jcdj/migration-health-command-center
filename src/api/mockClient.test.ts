import { describe, it, expect } from 'vitest'
import { MockApiClient } from './mockClient'
import { ApiError } from './client'

describe('MockApiClient', () => {
  it('listAccounts returns raw bundles with pagination meta', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.listAccounts()
    expect(res.data).toHaveLength(12)
    expect(res.total).toBe(12)
    expect(res.data[0].account).toHaveProperty('owner_email')
  })

  it('listAccounts honors page and pageSize', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.listAccounts({ page: 2, pageSize: 5 })
    expect(res.data).toHaveLength(5)
    expect(res.page).toBe(2)
    expect(res.pageSize).toBe(5)
    expect(res.total).toBe(12)
  })

  it('getAccount returns the matching raw bundle', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.getAccount('acct-3')
    expect(res.account.id).toBe('acct-3')
  })

  it('getAccount throws ApiError(404) for an unknown id', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    await expect(client.getAccount('acct-999')).rejects.toBeInstanceOf(ApiError)
  })
})
