import { describe, it, expect, vi, afterEach } from 'vitest'
import { HttpApiClient } from './httpClient'
import { ApiError } from './client'

function mockFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response)
}

afterEach(() => { vi.restoreAllMocks() })

describe('HttpApiClient', () => {
  it('listAccounts GETs the accounts endpoint and returns the envelope', async () => {
    const envelope = { data: [], page: 1, pageSize: 50, total: 0 }
    vi.stubGlobal('fetch', mockFetch(200, envelope))
    const client = new HttpApiClient('https://api.example.com')
    const res = await client.listAccounts({ page: 1, pageSize: 50 })
    expect(res).toEqual(envelope)
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example.com/accounts?page=1&pageSize=50',
      expect.any(Object),
    )
  })

  it('throws ApiError on a non-2xx response', async () => {
    vi.stubGlobal('fetch', mockFetch(500, { message: 'boom' }))
    const client = new HttpApiClient('https://api.example.com')
    await expect(client.listAccounts()).rejects.toBeInstanceOf(ApiError)
  })
})
