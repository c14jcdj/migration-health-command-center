import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PlaybookPanel } from './PlaybookPanel'

const rec = { action: 'Re-validate the tracking tag.', talkingPoint: 'We caught it early.' }

describe('PlaybookPanel', () => {
  it('shows the recommended action and talking point', () => {
    render(<PlaybookPanel recommendation={rec} rootCauseDetail="tag down" />)
    expect(screen.getByText(/Re-validate the tracking tag/)).toBeInTheDocument()
    expect(screen.getByText(/We caught it early/)).toBeInTheDocument()
  })

  it('shows a healthy message when there is no recommendation', () => {
    render(<PlaybookPanel recommendation={null} rootCauseDetail={null} />)
    expect(screen.getByText(/no action needed/i)).toBeInTheDocument()
  })
})
