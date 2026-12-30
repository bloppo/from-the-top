import { createPreviewApi } from '../../src/domain-designer/previewApi'
import type { PreviewResource } from '../../src/domain-designer/types'

const route = '/api/items'
const root: PreviewResource = { name: 'Item', title: 'Items', kind: 'root', route, fields: [
  { name: 'code', type: 'String', required: true, identifier: true, unique: true },
] }

it('keeps changes within a single preview and protects identifiers', async () => {
  const api = createPreviewApi([root])
  const signal = new AbortController().signal
  const row = await api.create(route, { code: 'A' })
  expect(await api.list(route, signal)).toHaveLength(4)
  await expect(api.create(route, { code: 'A' })).rejects.toThrow('unique')
  await expect(api.update(route, row.id, { code: 'B' })).rejects.toThrow('Identifiers')
  expect((await api.update(route, row.id, { code: 'A', value: 2 })).data.value).toBe(2)
  expect(await createPreviewApi([root]).list(route, signal)).toHaveLength(3)
  await api.remove(route, row.id)
  expect(await api.list(route, signal)).toHaveLength(3)
})

it('simulates only known commands without calling fetch', async () => {
  const fetchSpy = jest.spyOn(globalThis, 'fetch')
  fetchSpy.mockClear()
  try {
    const api = createPreviewApi([{ ...root, kind: 'command' }])
    expect(await api.execute(route, {})).toMatchObject({ simulated: true })
    await expect(api.execute('/api/other', {})).rejects.toThrow('Unknown')
    expect(fetchSpy).not.toHaveBeenCalled()
  } finally { fetchSpy.mockRestore() }
})
