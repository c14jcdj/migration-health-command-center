import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { DashboardProvider, useDashboard } from './store'
import { TIMELINE_DAYS } from '../domain/types'

const wrapper = ({ children }: { children: ReactNode }) => (
  <DashboardProvider seed={7} count={20}>{children}</DashboardProvider>
)

describe('dashboard store', () => {
  it('starts at the cutover day with assessments loaded', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    expect(result.current.currentDay).toBe(28)
    expect(result.current.assessments.length).toBe(20)
  })

  it('advancing the clock reveals more post-cutover data', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    act(() => result.current.advanceDay())
    expect(result.current.currentDay).toBe(29)
  })

  it('does not advance past the timeline end', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    act(() => {
      for (let i = 0; i < TIMELINE_DAYS + 5; i++) result.current.advanceDay()
    })
    expect(result.current.currentDay).toBe(TIMELINE_DAYS - 1)
  })
})
