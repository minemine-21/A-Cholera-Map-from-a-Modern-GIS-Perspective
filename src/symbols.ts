const blueRed = ['#2166ac','#92c5de','#f7f7f7','#f4a582','#b2182b']
const warm = ['#f7dbb2','#edb47c','#df8854','#c45636','#9a3025']
export function densityPalette(mode:string){return mode==='kde'?blueRed:warm}
