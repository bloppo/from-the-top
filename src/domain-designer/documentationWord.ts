import { Document, HeadingLevel, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import type { Specification } from './documentationModel'

async function picture(svg: SVGSVGElement) {
  const { width, height } = svg.viewBox.baseVal
  const scale = Math.min(450 / width, 560 / height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale * 3)
  canvas.height = Math.ceil(height * scale * 3)
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('width', String(canvas.width))
  copy.setAttribute('height', String(canvas.height))
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))
  await image.decode()
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  context.drawImage(image, 0, 0)
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed'))))
  return new ImageRun({ type: 'png', data: await png.arrayBuffer(),
    transformation: { width: Math.round(width * scale), height: Math.round(height * scale) } })
}

function table(rows: string[][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((cells, i) => new TableRow({
      tableHeader: i === 0,
      children: cells.map(text => new TableCell({
        shading: i === 0 ? { fill: 'DBEAFE' } : undefined,
        children: text.split(/\r?\n/).map(line => new Paragraph({ children: [new TextRun({ text: line, bold: i === 0 })] })),
      })),
    })),
  })
}

export async function word(doc: Specification, article: HTMLElement) {
  const children: (Paragraph | Table)[] = []
  const heading = (text: string, level: typeof HeadingLevel[keyof typeof HeadingLevel] = HeadingLevel.HEADING_1) =>
    children.push(new Paragraph({ text, heading: level, keepNext: true }))
  function body(text: string) {
    for (const line of text.split(/\r?\n/)) children.push(new Paragraph({ text: line, spacing: { after: 100 } }))
  }
  heading(doc.project.name + ' — Domain specification', HeadingLevel.TITLE)
  body('Generated ' + doc.generatedAt)
  body(doc.project.description)
  children.push(table([['Section', 'Records'], ...doc.groups.map(g => [g.title, String(g.entries.length)])]))
  heading('Glossary')
  children.push(table([['Name', 'Kind', 'Definition'], ...doc.glossary.map(t => [t.name, t.kind, t.description])]))
  for (const group of doc.groups) {
    heading(group.title)
    if (!group.entries.length) body('No records yet.')
    for (const item of group.entries) {
      heading(item.name, HeadingLevel.HEADING_2)
      item.details.forEach(body)
      for (const ref of item.refs) body(ref.label + ' — ' + ref.name)
      if (item.fields.length) children.push(table([['Field', 'Type', 'Properties', 'Description'],
        ...item.fields.map(f => [f.name, f.type, f.rules, f.description])]))
    }
  }
  for (const svg of article.querySelectorAll('figure svg')) {
    if (!(svg instanceof SVGSVGElement)) continue
    heading(svg.getAttribute('aria-label') ?? 'Diagram')
    children.push(new Paragraph({ children: [await picture(svg)] }))
  }
  return Packer.toBlob(new Document({ sections: [{ children }] }))
}
