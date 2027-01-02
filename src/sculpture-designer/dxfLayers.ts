export const layers = {
  CUT_OUTER:{index:1,color:'#dc2626',label:'Exterior cut'},
  CUT_INNER:{index:6,color:'#c026d3',label:'Interior cut'},
  SCORE_MOUNTAIN:{index:5,color:'#2563eb',label:'Mountain score'},
  SCORE_VALLEY:{index:3,color:'#15803d',label:'Valley score'},
  SCORE_FLAT:{index:4,color:'#0891b2',label:'Flat score'},
  ENGRAVE:{index:7,color:'#111827',label:'Engraving'},
  REFERENCE:{index:8,color:'#64748b',label:'Reference only'}
}
export type Layer = keyof typeof layers
export const order:Layer[] = ['REFERENCE','ENGRAVE','SCORE_FLAT','SCORE_MOUNTAIN','SCORE_VALLEY','CUT_INNER','CUT_OUTER']
