import { markdown, standalone } from '../../src/domain-designer/documentationExport'
import { documentationModel } from '../../src/domain-designer/documentationModel'
import type { Model } from '../../src/domain-designer/types'

const project: Model = { kind: 'project', id: 'p', name: 'Shop', parentId: '', description: '<script>alert(1)</script>', createdAt: '', updatedAt: '' }

it('escapes Markdown content and includes internal anchors', () => {
  const text = markdown(documentationModel(project, [project, { ...project, kind: 'domain', parentId: 'p', id: 'd', name: 'A|B' }]))
  expect(text).not.toContain('<script>')
  expect(text).toContain('[A\\|B](#record-d)')
  expect(text).toContain('<a id="record-d"></a>')
})

it('builds standalone HTML with a safe title, embedded styles and working contents', () => {
  const article = document.createElement('article')
  article.innerHTML = '<header id="intro"><h2></h2></header>'
  article.querySelector('h2')!.textContent = '</title><script>alert(1)</script>'
  const html = new DOMParser().parseFromString(standalone(article, 'body{color:blue}'), 'text/html')
  expect(html.querySelector('script')).toBeNull()
  expect(html.querySelector('style')?.textContent).toContain('color:blue')
  expect(html.querySelector('nav a')?.getAttribute('href')).toBe('#intro')
})
