import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MethodologyModal } from './MethodologyModal'
import { WEIGHTS } from '../engine/score'

describe('MethodologyModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<MethodologyModal open={false} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('explains the signals, score, and methodology when open', () => {
    render(<MethodologyModal open={true} onClose={() => {}} />)
    expect(screen.getByText(/how it works/i)).toBeInTheDocument()
    expect(screen.getByText('Ingestion Degradation')).toBeInTheDocument()
    expect(screen.getByText('Connection Health')).toBeInTheDocument()
    expect(screen.queryByText(/revenue at risk/i)).toBeNull()
    // weights table reflects the live engine weights (single source of truth)
    expect(screen.getByText(String(WEIGHTS.connectionHealth))).toBeInTheDocument()
  })

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn()
    render(<MethodologyModal open={true} onClose={onClose} />)
    screen.getByLabelText('Close').click()
    expect(onClose).toHaveBeenCalledOnce()
  })
})
