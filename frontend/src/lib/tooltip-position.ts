/** Fixed-position popovers must stay inside the viewport, even in clipped CRM panels. */
export type TooltipRect = {left:number;right:number;top:number;bottom:number};
export type TooltipSize = {width:number;height:number};
export type TooltipViewport = {width:number;height:number};
export type TooltipPlacement = 'top'|'bottom'|'left'|'right';
export type TooltipCoordinates = {left:number;top:number;placement:TooltipPlacement};

const GAP=10;
const EDGE=8;
const clamp=(v:number,min:number,max:number)=>Math.min(Math.max(v,min),Math.max(min,max));

export function positionTooltip(
 anchor:TooltipRect,
 size:TooltipSize,
 viewport:TooltipViewport,
 preferSide=false,
 preference?:TooltipPlacement
):TooltipCoordinates {
 const available={
  top:anchor.top-EDGE-GAP,
  bottom:viewport.height-anchor.bottom-EDGE-GAP,
  left:anchor.left-EDGE-GAP,
  right:viewport.width-anchor.right-EDGE-GAP
 };
 const fits=(side:TooltipPlacement)=>available[side]>=(side==='top'||side==='bottom'?size.height:size.width);
 let placement:TooltipPlacement;
 if(preference&&fits(preference)) placement=preference;
 else if(preferSide&&fits('right')) placement='right';
 else if(preferSide&&fits('left')) placement='left';
 else if(fits('top')) placement='top';
 else if(fits('bottom')) placement='bottom';
 else if(fits('right')) placement='right';
 else if(fits('left')) placement='left';
 else placement=available.top>=available.bottom?'top':'bottom';

 const middleX=(anchor.left+anchor.right-size.width)/2;
 const middleY=(anchor.top+anchor.bottom-size.height)/2;
 let left=middleX,top=middleY;
 switch(placement){
  case 'top':top=anchor.top-size.height-GAP;break;
  case 'bottom':top=anchor.bottom+GAP;break;
  case 'right':left=anchor.right+GAP;break;
  case 'left':left=anchor.left-size.width-GAP;break;
 }
 return {
  placement,
  left:clamp(left,EDGE,viewport.width-size.width-EDGE),
  top:clamp(top,EDGE,viewport.height-size.height-EDGE)
 };
}
