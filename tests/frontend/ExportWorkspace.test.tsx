import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { render,screen,fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ExportWorkspace from '../../src/sculpture-designer/ExportWorkspace'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { solid } from '../../src/sculpture-designer/solids'

it('previews one DXF per physical panel independently from SVG labels',async () => {
  const user = userEvent.setup()
  render(<ExportWorkspace model={solid('Cube',100)} selected="" select={jest.fn()} tabs={defaults.tabs}
    settings={{...defaults.output,scope:'All panels',panelIds:false,edgeIds:false}} change={jest.fn()}/>)
  await user.click(screen.getByText('Laser cutting · DXF'))
  expect(screen.getByText(/6 drawings/)).toBeVisible()
  await user.click(screen.getByLabelText('Engrave edge IDs'))
  expect(screen.getByLabelText('DXF toolpaths').querySelectorAll('text')).toHaveLength(4)
})

it('keeps physical copies in complete exports',() => {
  render(<ExportWorkspace model={solid('Cube',100)} selected="" select={jest.fn()} tabs={defaults.tabs}
    settings={{...defaults.output,scope:'Complete fabrication set'}} change={jest.fn()}/>)
  expect(screen.getByText('6 outlines · 6 sheets')).toBeVisible()
})

it('groups equivalent gussets into one sheet and counts every copy',() => {
  render(<ExportWorkspace model={solid('Icosahedron',100)} selected="" select={jest.fn()}
    tabs={{...defaults.tabs,gussets:{...defaultGussets,enabled:true}}}
    settings={{...defaults.output,scope:'Unique gusset patterns'}} change={jest.fn()}/>)
  expect(screen.getByText(/GS01 × 30/)).toBeVisible()
  expect(screen.getByText(/30 gussets · 1.5 mm stock/)).toBeVisible()
})

it('prints one true-size sheet per panel and removes the isolated print container',async () => {
  const user = userEvent.setup()
  const print = jest.spyOn(window,'print').mockImplementation(() => {
    expect(document.querySelectorAll('#sculpture-print .sculpture-sheet')).toHaveLength(6)
    expect(document.querySelector('#sculpture-print g rect')?.getAttribute('width')).toBe('25')
  })
  try {
    render(<ExportWorkspace model={solid('Cube',100)} selected="P01" select={jest.fn()} tabs={defaults.tabs}
      settings={{...defaults.output,scope:'All panels'}} change={jest.fn()}/>)
    await user.click(screen.getByText('Print or save PDF'))
    expect(print).toHaveBeenCalledTimes(1)
    fireEvent(window,new Event('afterprint'))
    expect(document.querySelector('#sculpture-print')).toBeNull()
  } finally { print.mockRestore() }
})
it('prevents export with invalid tabs',() => {
  render(<ExportWorkspace model={solid('Cube',5)} selected="P01" select={jest.fn()}
    tabs={{settings:{...defaults.tabs.settings,enabled:true},overrides:{}}} settings={defaults.output} change={jest.fn()}/>)
  expect(screen.getByRole('alert')).toHaveTextContent('invalid tabs')
  expect(screen.queryByText('Download SVG')).toBeNull()
})

it('blocks flanges shorter than their setback',() => {
  render(<ExportWorkspace model={solid('Cube',100)} selected="P01" select={jest.fn()}
    tabs={{settings:{...defaults.tabs.settings,enabled:true,depth:1},overrides:{},material:{...defaultMaterial,enabled:true}}}
    settings={defaults.output} change={jest.fn()}/>)
  expect(screen.getByRole('alert')).toHaveTextContent('invalid tabs')
  expect(screen.queryByText('Download SVG')).toBeNull()
})

it('blocks a three-way rib crossing',() => {
  render(<ExportWorkspace model={solid('Cube',100)} selected="" select={jest.fn()}
    tabs={{...defaults.tabs,ribs:{...defaultRibs,enabled:true,transverse:1}}}
    settings={{...defaults.output,scope:'All ribs'}} change={jest.fn()}/>)
  expect(screen.getByRole('alert')).toHaveTextContent('Overlapping slots')
  expect(screen.queryByText('Download SVG')).toBeNull()
})
