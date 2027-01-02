const request = require('supertest')
const { scryptSync } = require('node:crypto')


const mockRun = jest.fn()
const mockWrite = jest.fn(callback => callback({ run: mockRun }))
jest.mock('neo4j-driver', () => ({
  auth: { basic: jest.fn() },
  driver: () => ({
    session: () => ({ run: mockRun, executeWrite: mockWrite, close: jest.fn() }),
    close: jest.fn(),
  }),
}))
process.env.NEO4J_PASSWORD = 'test'
const { app, closeNeo4j } = require('../../backend/server')
const path = '/api/sculptures'
const all = ['sculpture:read', 'sculpture:create', 'sculpture:update', 'sculpture:delete']
const row = data => ({ records: [{ get: key => data[key] }] })
const passwordSalt = 'aabbccdd'
const passwordHash = scryptSync('test', Buffer.from(passwordSalt, 'hex'), 64).toString('hex')

async function login(permissions = all) {
  mockRun.mockResolvedValueOnce(row({ role: 'designer', permissions, passwordSalt, passwordHash }))
  const agent = request.agent(app)
  await agent.post('/api/login').send({ username: 'artist', password: 'test' }).expect(200)
  return agent
}

beforeEach(() => {
  mockRun.mockReset()
  mockWrite.mockClear()
})
afterAll(closeNeo4j)


const configuration = { modelType:'Cube', unit:'mm', geometryVersion:1, edgeLength:100,
  frequency:2, projection:'Flat', display:{ edges:true, surfaces:true, labels:true, separation:30 } }
const draft = { name:'Studio', configuration, description:'Test' }
const design = { id:'one', name:'Studio', description:'Test', revision:1, document:JSON.stringify(configuration) }
const current = row({ design })

it('validates fabrication preferences before saving and round trips overrides',async () => {
  const agent = await login()
  const settings = {shape:'Rectangular',depth:10,clearance:2,taper:30,enabled:true,foldLines:true,dimensions:true}
  const material = {name:'Cardboard',thickness:1.5,radius:1.5,kFactor:0.4,correction:0.1,reference:'Outside',
    enabled:true,showOriginal:true,showCompensated:true}
  const gussets = {enabled:true,shape:'Triangular',contact:20,count:1,clearance:10,relief:1,inherit:true,
    thickness:1.5,labels:true,overrides:{'G01-1':28,'G02-1':null}}
  const ribs = {enabled:true,style:'Ring',horizontal:1,vertical:1,transverse:0,ringWidth:15,inherit:true,
    thickness:1.5,clearance:0.5,slotClearance:0.2,automaticSlots:true,labels:true,overrides:{RH01:10,RV01:null}}
  const fabrication = {tabs:{settings,material,gussets,ribs,overrides:{E01:{owner:null},E02:{dimensions:{shape:'Rectangular',depth:5,clearance:1,taper:0}}}},
    output:{scope:'All panels',paper:'A4',orientation:'Portrait',margin:10,calibration:true,panelIds:true,edgeIds:true,foldLines:true,dimensions:false}}
  fabrication.laser = {compensate:true,kerf:0.18,exterior:true,interior:true,folds:true,panelIds:false,edgeIds:false,reference:false}
  fabrication.sheet = {width:600,height:900,gap:3,margin:10,grainLocked:true,stock:'All parts'}
  const config = {...configuration,fabrication}
  mockRun.mockResolvedValue(row({design:{...design,document:JSON.stringify(config)}}))
  const saved = await agent.post(path).send({...draft,configuration:config}).expect(201)
  expect(saved.body.configuration.fabrication).toEqual(fabrication)
  const write = mockRun.mock.calls.find(([,params]) => params?.document)
  expect(JSON.parse(write[1].document).fabrication).toEqual(fabrication)
  for (const bad of [{...fabrication,output:{...fabrication.output,margin:-1}},
    {...fabrication,laser:{...fabrication.laser,kerf:0}},
    {...fabrication,laser:{...fabrication.laser,folds:1}},
    {...fabrication,laser:{...fabrication.laser,kerf:-1}},
    {...fabrication,sheet:{...fabrication.sheet,gap:-1}},
    {...fabrication,sheet:{...fabrication.sheet,width:20}},
    {...fabrication,sheet:{...fabrication.sheet,grainLocked:'false'}},
    {...fabrication,tabs:{...fabrication.tabs,ribs:{...ribs,slotClearance:-1}}},
    {...fabrication,tabs:{...fabrication.tabs,ribs:{...ribs,overrides:{bad:10}}}},
    {...fabrication,tabs:{...fabrication.tabs,gussets:{...gussets,count:0}}},
    {...fabrication,tabs:{...fabrication.tabs,gussets:{...gussets,overrides:{'G99999-1':12}}}},
    {...fabrication,tabs:{...fabrication.tabs,material:{...material,kFactor:2}}},
    {...fabrication,tabs:{...fabrication.tabs,material:{...material,thickness:0}}},
    {...fabrication,tabs:{settings,overrides:{E99999:{owner:null}}}},
    {...fabrication,tabs:{settings:{...settings,depth:0},overrides:{}}}]) {
    await agent.post(path).send({...draft,configuration:{...config,fabrication:bad}}).expect(400)
  }
})

it('persists silhouette settings without mask data and rejects invalid selection options',async () => {
  const agent = await login()
  const mesh = {positions:[[0,0,0],[10,0,0],[0,10,0],[0,0,10]],triangles:[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]}
  const settings = {width:200,depth:30,threshold:128,invert:false,channel:'Auto',smoothing:1,tolerance:1,
    preserveOpenings:true,removeSpecks:true,allRegions:false}
  const generation = {method:'Silhouette',widthPixels:800,heightPixels:600,settings}
  const model = {geometryVersion:2,modelType:'Imported',filename:'shape.png',format:'PNG',unit:'mm',mesh,
    options:{center:true,mergeVertices:true,units:'mm',scale:1},generation,display:configuration.display}
  mockRun.mockResolvedValue(row({design:{...design,document:JSON.stringify(model)}}))
  await agent.post(path).send({...draft,configuration:{...model,generation:{...generation,mask:[1,0]}}}).expect(201)
  const write = mockRun.mock.calls.find(([,params]) => params?.document)
  expect(JSON.parse(write[1].document)).toEqual(model)
  for (const bad of [{threshold:-1},{channel:'Other'},{tolerance:200},{allRegions:'true'},{smoothing:6}]) {
    const input={...model,generation:{...generation,settings:{...settings,...bad}}}
    await agent.post(path).send({...draft,configuration:input}).expect(400)
  }
})

it('stores closed image reliefs and whitelists generation metadata without pixels',async () => {
  const agent = await login()
  const mesh = {positions:[[0,0,0],[10,0,0],[0,10,0],[0,0,10]],triangles:[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]}
  const settings = {width:200,depth:30,baseThickness:5,resolution:32,smoothing:1,invert:false}
  const generation = {method:'Relief',widthPixels:800,heightPixels:600,settings}
  const relief = {geometryVersion:2,modelType:'Imported',filename:'sample.jpg',format:'JPEG',unit:'mm',mesh,
    options:{center:true,mergeVertices:true,units:'mm',scale:1},generation,display:configuration.display}
  mockRun.mockResolvedValue(row({design:{...design,document:JSON.stringify(relief)}}))
  await agent.post(path).send({...draft,configuration:{...relief,generation:{...generation,pixels:[123]}}}).expect(201)
  const write = mockRun.mock.calls.find(([,params]) => params?.document)
  expect(JSON.parse(write[1].document)).toEqual(relief)
  for (const bad of [{filename:'sample.png'},{generation:null},{generation:{...generation,widthPixels:0}},
    {generation:{...generation,settings:{...settings,resolution:69}}},
    {mesh:{...mesh,triangles:mesh.triangles.slice(1)}}]) {
    await agent.post(path).send({...draft,configuration:{...relief,...bad}}).expect(400)
  }
})

it('round trips an imported mesh and rejects invalid documents before writing', async () => {
  const agent = await login()
  const mesh = {positions:[[0,0,0],[10,0,0],[0,10,0]],triangles:[[0,1,2]]}
  const imported = {geometryVersion:2,modelType:'Imported',filename:'test.obj',unit:'mm',format:'OBJ',mesh,
    options:{units:'mm',center:false,mergeVertices:true,scale:1},display:configuration.display}
  const saved = row({design:{...design,document:JSON.stringify(imported)}})
  mockRun.mockResolvedValue(saved)
  const response = await agent.post(path).send({...draft,configuration:imported}).expect(201)
  expect(response.body.configuration).toEqual(imported)
  const list = await agent.get(path+'?summary=1').expect(200)
  expect(list.body[0].configuration.panelCount).toBe(1)
  expect(list.body[0].configuration.mesh).toBeUndefined()
  const simplification = {originalPanels:100000,resultPanels:1,estimatedPercent:0.15,
    settings:{targetPanels:1,errorPercent:1,preserveBoundaries:false}}
  const reduced = {...imported,simplification}
  mockRun.mockResolvedValue(row({design:{...design,document:JSON.stringify(reduced)}}))
  const created = await agent.post(path).send({...draft,configuration:reduced}).expect(201)
  expect(created.body.configuration.simplification).toEqual(simplification)
  expect(JSON.parse(mockRun.mock.calls.at(-1)[1].document).simplification).toEqual(simplification)
  const summaries = await agent.get(path+'?summary=1').expect(200)
  expect(summaries.body[0].configuration.originalPanels).toBe(100000)
  for (const bad of [{originalPanels:100001},{resultPanels:3},{estimatedPercent:5},{settings:{}}]) {
    await agent.post(path).send({...draft,configuration:{...reduced,simplification:{...simplification,...bad}}}).expect(400)
  }
  for (const invalid of [{filename:'../test.obj'},{options:{}},{mesh:{...mesh,triangles:[[1,1,1]]}},
    {mesh:{...mesh,triangles:[[0,1,9]]}},{mesh:{...mesh,triangles:[[0,1,2],[2,1,0]]}}]) {
    await agent.post(path).send({...draft,configuration:{...imported,...invalid}}).expect(400)
  }
  await agent.post(path).send({...draft,description:'x'.repeat(150000)}).expect(400)
  await agent.post(path).send({...draft,description:'x'.repeat(4200000)}).expect(413)
})

it('requires read access and separate permission for each write', async () => {
  await request(app).get(path).expect(401)
  await (await login(['sculpture:create'])).get(path).expect(403)
  const agent = await login(['sculpture:read'])
  await agent.post(path).send(draft).expect(403)
  await agent.post(path+'/one/duplicate').expect(403)
  await agent.put(path+'/one').expect(403)
  await agent.patch(path+'/one').expect(403)
  await agent.delete(path+'/one').expect(403)
})

it('lists, opens and creates validated designs with server metadata', async () => {
  const agent = await login()
  mockRun.mockResolvedValue(current)
  const expected = { ...draft, id:'one',revision:1 }
  await agent.get(path).expect(200,[expected])
  await agent.get(path+'/one').expect(200,expected)
  await agent.post(path).send({...draft,createdBy:'other'}).expect(201,expected)
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('CREATE (s:SculptureDesign'),
    expect.objectContaining({actor:'artist',nameKey:'studio'}))
  mockRun.mockResolvedValueOnce({records:[]})
  await agent.get(path+'/absent').expect(404)
})

it('rejects invalid geometry, versions, display settings and duplicate names', async () => {
  const agent = await login()
  for (const bad of [{frequency:5},{edgeLength:0},{modelType:'Unknown'},{geometryVersion:2},{display:{}},{projection:'bad'}]) {
    await agent.post(path).send({...draft,configuration:{...configuration,...bad}}).expect(400)
  }
  await agent.post(path).send({...draft,name:'  '}).expect(400)
  mockRun.mockRejectedValueOnce({code:'Neo.ClientError.Schema.ConstraintValidationFailed'})
  await agent.post(path).send(draft).expect(409)
})

it('locks records, checks all stale revisions and requires delete confirmation', async () => {
  const agent = await login()
  mockRun.mockResolvedValue(current)
  for (const route of [agent.put(path+'/one'),agent.patch(path+'/one'),agent.post(path+'/one/duplicate'),agent.delete(path+'/one')]) {
    await route.send({...draft,revision:2,confirmed:true}).expect(409)
  }
  await agent.delete(path+'/one').send({revision:1}).expect(400)
  await agent.delete(path+'/one').send({revision:1,confirmed:true}).expect(204)
  expect(mockRun).toHaveBeenCalledWith(expect.stringContaining('SET s._lock'),{id:'one'})
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('DELETE s'),{id:'one'})
})

it('updates, renames and copies within transactions using independent identifiers', async () => {
  const agent = await login()
  const changed = row({design:{...design,revision:2,name:'New'}})
  mockRun.mockResolvedValueOnce(current).mockResolvedValueOnce(changed)
  await agent.put(path+'/one').send({...draft,name:'New',revision:1}).expect(200)
  mockRun.mockResolvedValueOnce(current).mockResolvedValueOnce(changed)
  await agent.patch(path+'/one').send({name:'New',revision:1}).expect(200)
  mockRun.mockResolvedValueOnce(current).mockResolvedValueOnce(row({design:{...design,id:'two',name:'Copy'}}))
  await agent.post(path+'/one/duplicate').send({name:'Copy',revision:1}).expect(201)
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('CREATE'),expect.objectContaining({
    id:expect.not.stringMatching(/^one$/),name:'Copy',
  }))
  expect(JSON.parse(mockRun.mock.calls.at(-1)[1].document)).toEqual(configuration)
  expect(mockWrite).toHaveBeenCalledTimes(3)
})
