import { describe, it, expect } from 'vitest'
import { createApiClient } from './index'
import { MockApiClient } from './mockClient'
import { HttpApiClient } from './httpClient'

describe('createApiClient', () => {
  it('returns a MockApiClient when no base URL is configured', () => {
    expect(createApiClient(undefined)).toBeInstanceOf(MockApiClient)
  })

  it('returns an HttpApiClient when a base URL is configured', () => {
    expect(createApiClient('https://api.example.com')).toBeInstanceOf(HttpApiClient)
  })
})
