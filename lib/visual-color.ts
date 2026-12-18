// Older TV canvases throw on eight-digit hex gradient stops.
export function translucent(hex:string, alpha:number){
  const rgb=parseInt(hex.slice(1),16);
  return 'rgba('+(rgb>>16)+','+((rgb>>8)&255)+','+(rgb&255)+','+alpha/255+')';
}
