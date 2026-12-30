import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LivePreview from '../../src/domain-designer/LivePreview'
import type { Model } from '../../src/domain-designer/types'

jest.mock('virtual:designer-preview', () => ({ createPreview: () => () => null }), { virtual: true })

const project: Model = { id: 'p', kind: 'project', name: 'Game', parentId: '', description: '', createdAt: '', updatedAt: '' }
const models: Model[] = [project,
  { ...project, id: 'd', kind: 'domain', parentId: 'p' },
  { ...project, id: 'c', kind: 'context', parentId: 'd' },
  { ...project, id: 'a', kind: 'aggregate', parentId: 'c' },
  { ...project, id: 'e', kind: 'entity', parentId: 'a', rootFor: 'a' },
]

it('changes the viewport without replacing the isolated frame', async () => {
  const user = userEvent.setup()
  render(<LivePreview project={project} models={models} review={jest.fn()} />)
  const frame = screen.getByTitle('Generated application preview')
  expect(frame).toHaveAttribute('sandbox', 'allow-same-origin allow-forms')
  for (const [name, width] of [['Tablet', '768px'], ['Mobile', '390px'], ['Desktop', '100%']]) {
    await user.click(screen.getByRole('button', { name }))
    expect(screen.getByTitle('Generated application preview')).toBe(frame)
    expect(frame.style.width).toBe(width)
  }
  await user.click(screen.getByRole('button', { name: 'Reset sample data' }))
  expect(screen.getByText(/Temporary records/)).toBeVisible()
})

it('shows empty states and directs invalid models to validation', async () => {
  const user = userEvent.setup()
  const review = jest.fn()
  const { rerender } = render(<LivePreview project={project} models={[project]} review={review} />)
  expect(screen.getByText(/Add an aggregate root/)).toBeVisible()
  rerender(<LivePreview project={project} models={models.map(m => ({ ...m, rootFor: undefined }))} review={review} />)
  await user.click(screen.getByRole('button', { name: 'Review validation' }))
  expect(review).toHaveBeenCalledTimes(1)
  expect(screen.queryByTitle('Generated application preview')).toBeNull()
})
