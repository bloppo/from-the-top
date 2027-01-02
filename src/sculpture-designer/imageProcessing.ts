// Transparent areas contribute no height, including when brightness is inverted.
export function luminance(pixels:Uint8ClampedArray,invert:boolean) {
  const values = new Float64Array(pixels.length/4)
  for (let i=0;i<values.length;i++) {
    const j = i*4
    const gray = (2126*pixels[j]+7152*pixels[j+1]+722*pixels[j+2])/2550000
    values[i] = (invert ? 1-gray : gray)*pixels[j+3]/255
  }
  return values
}

export function smooth(values:Float64Array,columns:number,rows:number,passes:number) {
  let current = values
  for (let pass=0;pass<passes;pass++) {
    const next = new Float64Array(current.length)
    for (let y=0;y<rows;y++) for (let x=0;x<columns;x++) {
      const i = y*columns+x
      next[i] = (current[i]*4+current[x ? i-1 : i]+current[x+1<columns ? i+1 : i]+
        current[y ? i-columns : i]+current[y+1<rows ? i+columns : i])/8
    }
    current = next
  }
  return current
}
