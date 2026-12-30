import { strFromU8, unzipSync } from 'fflate'
import { projectArchive } from '../../src/er-designer/projectExport'
import { generateProject } from '../../src/er-designer/projectGenerator'
import { parseSQL } from '../../src/er-designer/sqlParser'

it('packages only generated files under a fixed root with blank credentials', () => {
  const { model } = parseSQL('CREATE TABLE products (id INTEGER PRIMARY KEY);')
  const project = generateProject(model)
  const files = unzipSync(projectArchive(project))
  expect(Object.keys(files).sort()).toEqual(Object.keys(project.files).map(p => 'generated-project/' + p).sort())
  expect(strFromU8(files['generated-project/.env.example'])).toMatch(/^DATABASE_URL=\nAPP_PASSWORD=\nALLOW_WRITES=false/)
  expect(Object.keys(files).join(' ')).not.toMatch(/node_modules|\.env |previewData/)
  expect(() => projectArchive({ ...project, errors: ['invalid'] })).toThrow(/generation errors/)
})
