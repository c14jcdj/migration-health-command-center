import type { ApiClient } from './client'
import { MockApiClient } from './mockClient'
import { HttpApiClient } from './httpClient'

export type { ApiClient } from './client'
export { ApiError } from './client'

// Pure selector — testable without env. Pass a base URL to get the real client,
// omit it for the local mock.
export function createApiClient(baseUrl: string | undefined): ApiClient {
  if (baseUrl && baseUrl.trim() !== '') return new HttpApiClient(baseUrl)
  return new MockApiClient()
}

// The app-wide singleton, wired from Vite env. Set VITE_API_BASE_URL to swap
// from the local mock to a real backend — no other code changes required.
export const apiClient: ApiClient = createApiClient(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
)
