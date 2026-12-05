import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { positionTooltip, type TooltipCoordinates, type TooltipPlacement } from '../lib/tooltip-position';

/**
 * One app-wide icon tooltip. Works even when the trigger lives inside a clipped
 * table, modal or drawer; it never relies on browser-native `title` bubbles.
 */
const HOVER_DELAY_MS=180;

function findTrigger(start:EventTarget|null):Element|null {
 let node=start instanceof Element?start:null;
 while(node){
  if(node instanceof Element){
   if(node.hasAttribute('data-native-tooltip'))return null;
   const explicit=node.getAttribute('data-mb-tooltip')?.trim();
   const accessible=node.getAttribute('aria-label')?.trim();
   const isIconOnly=(node.matches('button,a,[role="button"]')&&!node.textContent?.trim())||node.matches('svg[aria-label]');
   if((explicit||isIconOnly&&accessible)&&!node.matches(':disabled,[aria-disabled="true"]'))return node;
  }
  node=node.parentElement;
 }
 return null;
}

/** Move legacy native titles into the new tooltip system, including dynamically mounted controls. */
function upgradeTitles(root:Element){
 const upgrade=(element:Element)=>{
  const value=element.getAttribute('title')?.trim();
  if(!value)return;
  element.setAttribute('data-mb-tooltip',value);
  if(element.matches('button,a,[role="button"]')&&!element.getAttribute('aria-label')&&!element.textContent?.trim()){
   element.setAttribute('aria-label',value);
  }
  element.removeAttribute('title');
 };
 if(root.hasAttribute('title'))upgrade(root);
 root.querySelectorAll('[title]').forEach(upgrade);
}

export function GlobalTooltip(){
 const [label,setLabel]=useState('');
 const [coords,setCoords]=useState<TooltipCoordinates|null>(null);
 const anchor=useRef<Element|null>(null);
 const bubble=useRef<HTMLDivElement|null>(null);
 const hoverTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const updatePosition=()=>{
  const node=anchor.current;
  const tip=bubble.current;
  if(!node||!tip||!node.isConnected)return;
  const rect=node.getBoundingClientRect();
  if(rect.bottom<0||rect.top>window.innerHeight||rect.right<0||rect.left>window.innerWidth){setLabel('');setCoords(null);anchor.current=null;return;}
  const placement=node.getAttribute('data-mb-tooltip-placement');
  setCoords(positionTooltip(rect,{width:tip.offsetWidth,height:tip.offsetHeight},{width:window.innerWidth,height:window.innerHeight},!!node.closest('.side-nav'),placement==='top'||placement==='bottom'||placement==='left'||placement==='right'?placement as TooltipPlacement:undefined));
 };
 useLayoutEffect(()=>{if(label)updatePosition();else setCoords(null)},[label]);
 useEffect(()=>{
  const cancelTimer=()=>{if(hoverTimer.current!==null){clearTimeout(hoverTimer.current);hoverTimer.current=null}};
  const hide=()=>{cancelTimer();anchor.current=null;setLabel('');setCoords(null)};
  const show=(target:Element,immediate:boolean)=>{
   if(target===anchor.current)return;
   cancelTimer();anchor.current=target;setLabel('');setCoords(null);
   const text=target.getAttribute('data-mb-tooltip')?.trim()||target.getAttribute('aria-label')?.trim();
   if(!text)return;
   const activate=()=>{if(anchor.current===target&&target.isConnected)setLabel(text)};
   if(immediate)activate();else hoverTimer.current=setTimeout(activate,HOVER_DELAY_MS);
  };
  const pointerOver=(event:PointerEvent)=>{
   if(event.pointerType==='touch')return;
   const target=findTrigger(event.target);
   if(target)show(target,false);
  };
  const pointerOut=(event:PointerEvent)=>{
   const node=anchor.current;
   if(node&&event.target instanceof Node&&node.contains(event.target)){
    if(event.relatedTarget instanceof Node&&node.contains(event.relatedTarget))return;
    hide();
   }
  };
  const focusIn=(event:FocusEvent)=>{
   const target=findTrigger(event.target);
   if(target&&target.matches(':focus-visible'))show(target,true);
  };
  const focusOut=(event:FocusEvent)=>{
   if(anchor.current&&event.target instanceof Node&&anchor.current.contains(event.target))hide();
  };
  const keyDown=(event:KeyboardEvent)=>{if(event.key==='Escape')hide()};
  const pointerDown=()=>hide();
  const scroll=()=>{if(anchor.current&&bubble.current)updatePosition()};

  // Remove native title bubbles throughout the app, including modals and popovers.
  upgradeTitles(document.body);
  const observer=new MutationObserver(records=>{
   for(const record of records){
    if(record.type==='attributes'&&record.target instanceof Element)upgradeTitles(record.target);
    else for(const child of record.addedNodes)if(child instanceof Element)upgradeTitles(child);
   }
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['title']});
  document.addEventListener('pointerover',pointerOver,true);
  document.addEventListener('pointerout',pointerOut,true);
  document.addEventListener('pointerdown',pointerDown,true);
  document.addEventListener('focusin',focusIn,true);
  document.addEventListener('focusout',focusOut,true);
  document.addEventListener('keydown',keyDown,true);
  window.addEventListener('resize',scroll);
  window.addEventListener('scroll',scroll,true);
  return()=>{
   cancelTimer();observer.disconnect();
   document.removeEventListener('pointerover',pointerOver,true);
   document.removeEventListener('pointerout',pointerOut,true);
   document.removeEventListener('pointerdown',pointerDown,true);
   document.removeEventListener('focusin',focusIn,true);
   document.removeEventListener('focusout',focusOut,true);
   document.removeEventListener('keydown',keyDown,true);
   window.removeEventListener('resize',scroll);
   window.removeEventListener('scroll',scroll,true);
  };
 },[]);
 return label?createPortal(<div id="mb-global-tooltip" ref={bubble} className="mb-global-tooltip" role="tooltip" data-placement={coords?.placement||'top'} style={{top:coords?.top??0,left:coords?.left??0,visibility:coords?'visible':'hidden'}}>{label}</div>,document.body):null;
}
