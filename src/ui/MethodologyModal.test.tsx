import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MethodologyModal } from './MethodologyModal'
import { WEIGHTS } from '../engine/score'

describe('MethodologyModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<MethodologyModal open={false} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('explains the signals, score, and projection when open', () => {
    render(<MethodologyModal open={true} onClose={() => {}} />)
    expect(screen.getByText(/how it works/i)).toBeInTheDocument()
    expect(screen.getByText(/Tracking integrity/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Revenue at risk/i })).toBeInTheDocument()
    // weights table reflects the live engine weights (single source of truth)
    expect(screen.getByText(String(WEIGHTS.revenue))).toBeInTheDocument()
  })

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn()
    render(<MethodologyModal open={true} onClose={onClose} />)
    screen.getByLabelText('Close').click()
    expect(onClose).toHaveBeenCalledOnce()
  })
})
