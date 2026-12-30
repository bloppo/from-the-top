import { formFile } from '../../src/domain-designer/formGenerator'

it('preserves identifiers, scopes nested keys and converts form values', () => {
  const { content } = formFile()
  expect(content).toContain('original[f.name]')
  expect(content).toContain('prefix + field.name')
  expect(content).toContain("key + '.'")
  expect(content).toContain('Number.isSafeInteger')
  expect(content).toContain("raw === 'true'")
  expect(content).toContain('toISOString()')
})
