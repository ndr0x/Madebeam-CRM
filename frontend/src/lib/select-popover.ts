/** Place a select menu in viewport coordinates, outside of clipping ancestor panels. */
export type SelectMenuPosition = {top:number;left:number;width:number;maxHeight:number};
export function positionSelectMenu(
 trigger:{top:number;bottom:number;left:number;width:number},
 viewport:{width:number;height:number},
 naturalHeight:number,
 preferredWidth:number,
):SelectMenuPosition {
 const margin=8;
 const gap=6;
 const width=Math.max(0,Math.min(preferredWidth,viewport.width-2*margin));
 const left=Math.max(margin,Math.min(trigger.left,viewport.width-width-margin));
 const contentHeight=Math.min(265,naturalHeight);
 const below=Math.max(0,viewport.height-trigger.bottom-gap-margin);
 const above=Math.max(0,trigger.top-gap-margin);
 const flip=contentHeight>below&&above>below;
 const maxHeight=Math.min(265,flip?above:below);
 const top=flip?Math.max(margin,trigger.top-gap-Math.min(contentHeight,maxHeight)):trigger.bottom+gap;
 return {top,left,width,maxHeight};
}
