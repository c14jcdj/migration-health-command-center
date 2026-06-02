import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { DashboardProvider, useDashboard } from './store'
import { TIMELINE_DAYS } from '../domain/types'

const wrapper = ({ children }: { children: ReactNode }) => (
  <DashboardProvider seed={7} count={20}>{children}</DashboardProvider>
)

describe('dashboard store', () => {
  it('loads the fully-migrated portfolio assessments', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    expect(result.current.currentDay).toBe(TIMELINE_DAYS - 1)
    expect(result.current.assessments.length).toBe(20)
  })

  it('surfaces at-risk/critical accounts immediately (no time travel needed)', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    const risky = result.current.assessments.filter(
      (a) => a.health.status === 'at-risk' || a.health.status === 'critical',
    )
    expect(risky.length).toBeGreaterThan(0)
  })

  it('selects an account for drill-down', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    act(() => result.current.select('adv-1'))
    expect(result.current.selectedId).toBe('adv-1')
  })
})
