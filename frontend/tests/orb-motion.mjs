import assert from 'node:assert/strict';
import { orbFrameAt, ORB_REST_FRAME, ORB_LOOP_SECONDS, resolveOrbFrame } from '../src/lib/orb-motion.ts';
let count=0;
const check=(condition,message)=>{assert.ok(condition,message);count++};
const close=(a,b,epsilon=.0001)=>Math.abs(a-b)<=epsilon;
for(const speed of ['calm','balanced','quick']){
 const f0=orbFrameAt(0,speed), fLoop=orbFrameAt(ORB_LOOP_SECONDS[speed],speed);
 check(close(f0.coreRadius,115),`rest pose at t=0 for ${speed}`);
 check(close(f0.coreRadius,fLoop.coreRadius),`loop continuity for ${speed}`);
 check(close(f0.eyes.leftX,fLoop.eyes.leftX),`eye loop continuity for ${speed}`);
 check(close(f0.dots[0].r,fLoop.dots[0].r),`dot loop continuity for ${speed}`);
 check(close(orbFrameAt(ORB_LOOP_SECONDS[speed]*.59,speed).coreRadius,0),`core absent during orbit for ${speed}`);
 check(orbFrameAt(ORB_LOOP_SECONDS[speed]*.59,speed).dots.every(d=>d.r>0),`three visible dots in orbit for ${speed}`);
 const towardEnd=orbFrameAt(ORB_LOOP_SECONDS[speed]*.985,speed);
 check(close(towardEnd.coreRadius,115),`settles back before loop for ${speed}`);
}
const noEyes=orbFrameAt(ORB_LOOP_SECONDS.balanced*.205,'balanced',0);
const withEyes=orbFrameAt(ORB_LOOP_SECONDS.balanced*.205,'balanced',1);
check(close(noEyes.eyes.y,-12),'eye movement can be disabled');
check(withEyes.eyes.y<noEyes.eyes.y,'eyes glance upward');
check(orbFrameAt(.01).dots.length===3,'exactly three orbiting dots');
const mid=orbFrameAt(ORB_LOOP_SECONDS.balanced*.55,'balanced');
const resolution=resolveOrbFrame(mid,1);
check(close(resolution.coreRadius,ORB_REST_FRAME.coreRadius),'resolution grows core back to rest');
check(resolution.dots.every(d=>close(d.r,0)),'resolution hides satellites');
check(close(resolveOrbFrame(mid,0).coreRadius,mid.coreRadius),'no jump when resolution begins');
check(close(resolveOrbFrame(mid,.5).eyes.opacity,0),'eyes stay hidden during early reassembly');
check(orbFrameAt(Infinity).coreRadius===115,'bad timestamp falls back to rest');
console.log(`PASS ${count} black-orb motion assertions.`);
