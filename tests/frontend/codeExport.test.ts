/** @jest-environment node */
import { strFromU8, unzipSync } from 'fflate'
import { archive } from '../../src/domain-designer/codeExport'

it('round-trips generated paths and Unicode text in the ZIP', () => {
  const files = [
    { path: 'domain/entities/Piece.ts', content: 'export class Piece {}\n' },
    { path: 'README.md', content: 'Checkers — modèle' },
  ]
  const entries = unzipSync(archive(files))
  expect(Object.keys(entries)).toEqual(files.map(f => f.path))
  for (const file of files) expect(strFromU8(entries[file.path])).toBe(file.content)
})
