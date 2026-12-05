/**
 * Deterministic, renderer-agnostic motion engine for the Madebeam Orb.
 * Source geometry is retained from black-orb-mark.svg (115px radius,
 * 18.5x25.5 eyes at x=0 and 74, y=-12). The viewport is cropped around
 * that geometry in the React component, without changing the mark itself.
 */
export type OrbSpeed = 'calm' | 'balanced' | 'quick';
export type OrbPhase = 'observe' | 'look' | 'separate' | 'orbit' | 'reassemble' | 'rest';
export type OrbDot = { x:number; y:number; r:number; depth:number };
export type OrbFrame = {
 coreRadius:number;
 eyes:{ leftX:number; rightX:number; y:number; ry:number; opacity:number };
 dots:OrbDot[];
 rotation:number;
 offsetX:number;
 offsetY:number;
 phase:OrbPhase;
};

export const ORB_LOOP_SECONDS:Readonly<Record<OrbSpeed,number>> = {calm:7.2,balanced:5.6,quick:4.2};
export const ORB_SOURCE_GEOMETRY = Object.freeze({radius:115,eyeRx:18.5,eyeRy:25.5,rightEyeX:74,eyeY:-12});
const clamp=(value:number,min=0,max=1)=>Math.min(max,Math.max(min,value));
const ease=(value:number)=>{const t=clamp(value);return t*t*t*(t*(t*6-15)+10)};
const gate=(t:number,start:number,end:number)=>ease((t-start)/(end-start));
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;

function blinkAt(p:number,start:number,duration:number):number {
 if(p<start||p>start+duration)return 1;
 const middle=start+duration*0.42;
 return p<middle ? mix(1,.055,gate(p,start,middle)) : mix(.055,1,gate(p,middle,start+duration));
}

export const ORB_REST_FRAME:OrbFrame = {
 coreRadius:115,
 eyes:{leftX:0,rightX:74,y:-12,ry:25.5,opacity:1},
 dots:[{x:0,y:0,r:0,depth:0},{x:0,y:0,r:0,depth:0},{x:0,y:0,r:0,depth:0}],
 rotation:0,offsetX:0,offsetY:0,phase:'rest'
};

/** Smooth in/out across the loop seam: frame(0) equals frame(duration). */
export function orbFrameAt(seconds:number,speed:OrbSpeed='balanced',eyeMotion=0.68):OrbFrame {
 const cycle=ORB_LOOP_SECONDS[speed];
 const p=(((Number.isFinite(seconds)?seconds:0)%cycle)+cycle)%cycle/cycle;
 const intensity=clamp(eyeMotion,0,1);
 const separate=gate(p,.255,.385);
 const reassemble=gate(p,.785,.905);
 const split=separate*(1-reassemble);
 const looking=gate(p,.155,.242)*(1-gate(p,.278,.385));
 const glanceBack=gate(p,.902,.935)*(1-gate(p,.955,.98));
 const gazeX=-11*looking*intensity+2*glanceBack*intensity;
 const gazeY=-20*looking*intensity+3*glanceBack*intensity;
 const eyelid=Math.min(blinkAt(p,.088,.041),blinkAt(p,.930,.039));
 const faceVisibility=1-gate(split,.002,.032);
 const centerRadius=115*Math.pow(Math.max(0,1-1.22*split),1.33);
 const orbit=gate(p,.345,.815);
 const theta=-Math.PI/2+2*Math.PI*1.65*orbit;
 const dots:OrbDot[]=[];
 for(let i=0;i<3;i++){
  const phi=theta+2*Math.PI*i/3;
  const depth=Math.sin(phi);
  const perspective=.82+.24*(depth+1)/2;
  dots.push({
   x:110*Math.cos(phi)*split,
   y:36*Math.sin(phi)*split,
   r:36*perspective*split,
   depth
  });
 }
 const shift=gate(p,.27,.4)*(1-gate(p,.79,.92));
 return {
  coreRadius: centerRadius,
  eyes:{leftX:gazeX,rightX:74+gazeX,y:-12+gazeY,ry:25.5*eyelid*faceVisibility,opacity:faceVisibility},
  dots,
  rotation:(-4.6*looking+2.3*glanceBack)*(1-split),
  offsetX:4.2*shift*Math.sin(Math.PI*orbit),
  offsetY:-2.5*shift*Math.sin(Math.PI*orbit),
  phase:p<.155?'observe':p<.255?'look':p<.385?'separate':p<.785?'orbit':p<.905?'reassemble':'rest'
 };
}

/** On success or error, resolve from *the current* frame; never teleport. */
export function resolveOrbFrame(from:OrbFrame,normalizedTime:number):OrbFrame {
 const u=ease(normalizedTime);
 return {
  coreRadius:mix(from.coreRadius,115,u),
  eyes:{
   leftX:mix(from.eyes.leftX,0,u),rightX:mix(from.eyes.rightX,74,u),
   y:mix(from.eyes.y,-12,u),ry:mix(from.eyes.ry,25.5,u),
   opacity:from.eyes.opacity>.5?mix(from.eyes.opacity,1,u):gate(u,.85,.99)
  },
  dots:from.dots.map(dot=>({x:mix(dot.x,0,u),y:mix(dot.y,0,u),r:mix(dot.r,0,u),depth:dot.depth})),
  rotation:mix(from.rotation,0,u),offsetX:mix(from.offsetX,0,u),offsetY:mix(from.offsetY,0,u),phase:'rest'
 };
}
