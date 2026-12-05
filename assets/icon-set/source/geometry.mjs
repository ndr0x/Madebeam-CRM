// Editable centerline geometry is expanded locally. No third-party icon library.
const n = x => Number(x.toFixed(5));
export const attrs = o => Object.entries(o).map(([k,v])=>`${k}="${v}"`).join(' ');
export function polyStroke(points, width=1.5, closed=false) {
  const r=width/2, segments=[];
  const p=points.map(([x,y])=>[n(x),n(y)]);
  for(let i=1;i<p.length+(closed?1:0);i++){
    const a=p[i-1],b=p[i%p.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len<1e-8)continue;const nx=-dy/len*r,ny=dx/len*r;
    segments.push(`M${n(a[0]-nx)} ${n(a[1]-ny)}L${n(b[0]-nx)} ${n(b[1]-ny)}L${n(b[0]+nx)} ${n(b[1]+ny)}L${n(a[0]+nx)} ${n(a[1]+ny)}Z`);
  }
  for(const [x,y] of p)segments.push(`M${n(x+r)} ${y}a${r} ${r} 0 1 1 ${-width} 0a${r} ${r} 0 1 1 ${width} 0Z`);
  return segments.join('');
}
export function flatten(d, transform=p=>p){
  const tokens=d.match(/[MLHVQCZmlhvqcz]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)||[];
  let i=0,command='',current=[0,0],start=[0,0],paths=[],points=[];
  const point=()=>[Number(tokens[i++]),Number(tokens[i++])];
  const emit=p=>{points.push(transform(p));current=p;};
  const finish=closed=>{if(points.length)paths.push({points,closed});points=[];};
  while(i<tokens.length){
    if(/[a-z]/i.test(tokens[i]))command=tokens[i++];
    const relative=command===command.toLowerCase(),cmd=command.toUpperCase(),origin=[...current];
    const absolute=p=>relative?[p[0]+origin[0],p[1]+origin[1]]:p;
    if(cmd==='M'){finish(false);const p=absolute(point());start=p;emit(p);command=relative?'l':'L';}
    else if(cmd==='L')emit(absolute(point()));
    else if(cmd==='H')emit([Number(tokens[i++])+(relative?origin[0]:0),origin[1]]);
    else if(cmd==='V')emit([origin[0],Number(tokens[i++])+(relative?origin[1]:0)]);
    else if(cmd==='Q'){
      const b=absolute(point()),c=absolute(point());const steps=Math.max(8,Math.ceil((Math.hypot(b[0]-origin[0],b[1]-origin[1])+Math.hypot(c[0]-b[0],c[1]-b[1]))*4));
      for(let j=1;j<=steps;j++){const t=j/steps,u=1-t;emit([u*u*origin[0]+2*u*t*b[0]+t*t*c[0],u*u*origin[1]+2*u*t*b[1]+t*t*c[1]]);}
    }else if(cmd==='C'){
      const b=absolute(point()),c=absolute(point()),end=absolute(point());const steps=Math.max(12,Math.ceil((Math.hypot(b[0]-origin[0],b[1]-origin[1])+Math.hypot(c[0]-b[0],c[1]-b[1])+Math.hypot(end[0]-c[0],end[1]-c[1]))*4));
      for(let j=1;j<=steps;j++){const t=j/steps,u=1-t;emit([u*u*u*origin[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*end[0],u*u*u*origin[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*end[1]]);}
    }else if(cmd==='Z'){finish(true);current=[...start];command='';}
    else throw new Error('Unsupported editable command '+command);
  }
  finish(false);return paths;
}
export function drawing(parts){
  const editable=[],filled=[];
  for(const part of parts){
    if(part.raw){editable.push(part.raw);filled.push(part.raw);continue;}
    const width=part.width||1.5,transform=part.transform||(([x,y])=>[x,y]);
    if(part.d){
      const paths=flatten(part.d,transform);
      editable.push(part.transform?`<g transform="${part.svgTransform}"><path d="${part.d}" fill="none" stroke="currentColor" stroke-width="${width/(part.scale||1)}" stroke-linecap="round" stroke-linejoin="round"/></g>`:`<path d="${part.d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`);
      filled.push(`<path d="${paths.map(p=>polyStroke(p.points,width,p.closed)).join('')}"/>`);
    }else if(part.circle){
      const [cx,cy,r]=part.circle,outer=r+width/2,inner=Math.max(0,r-width/2);
      editable.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="currentColor" stroke-width="${width}"/>`);
      filled.push(`<path fill-rule="evenodd" d="M${cx+outer} ${cy}a${outer} ${outer} 0 1 1 ${-2*outer} 0a${outer} ${outer} 0 1 1 ${2*outer} 0Z${inner?`M${cx+inner} ${cy}a${inner} ${inner} 0 1 1 ${-2*inner} 0a${inner} ${inner} 0 1 1 ${2*inner} 0Z`:''}"/>`);
    }else if(part.dot){const[cx,cy,r]=part.dot;const tag=`<circle cx="${cx}" cy="${cy}" r="${r}"/>`;editable.push(tag);filled.push(tag);}
  }
  return {editable:editable.join(''),body:filled.join('')};
}
export const line=d=>({d});
export const circle=(...v)=>({circle:v});
export const dot=(...v)=>({dot:v});
export const handset='M3.15 1.75H4.9L6.15 4.85Q6.35 5.3 5.95 5.65L4.95 6.5Q6.5 9.55 9.5 11L10.3 9.95Q10.6 9.6 11.05 9.8L13.8 11.15Q14.3 11.4 14.05 12L13.4 13.65Q13.15 14.3 12.5 14.15C6.8 13.5 2.5 9.25 1.85 3.5Q1.7 2.85 2.3 2.4Z';
// v1.1 handset: one solid silhouette with rounded terminals and an open inner elbow.
export const solidHandset='M3.05 1.25H4.8C5.32 1.25 5.78 1.57 5.96 2.06L7 4.88C7.15 5.29 7.04 5.75 6.7 6.04L5.65 6.93C6.47 8.39 7.61 9.53 9.07 10.35L9.96 9.3C10.25 8.96 10.71 8.85 11.12 9L13.94 10.04C14.43 10.22 14.75 10.68 14.75 11.2V12.95C14.75 13.99 13.86 14.82 12.82 14.72C6.75 14.12 1.88 9.25 1.28 3.18C1.18 2.14 2.01 1.25 3.05 1.25Z';
export const microphone=[line('M6 3.75Q6 1.75 8 1.75Q10 1.75 10 3.75V7.5Q10 9.5 8 9.5Q6 9.5 6 7.5Z'),line('M3.75 6.75V7.5Q3.75 11.75 8 11.75Q12.25 11.75 12.25 7.5V6.75M8 11.75V14.25M5.75 14.25H10.25')];
export function badgeBody(base,badge,id){
  const clip=`<defs><clipPath id="${id}"><path clip-rule="evenodd" d="M-1-1H17V17H-1ZM9 9H17V17H9Z"/></clipPath></defs>`;
  return clip+`<g clip-path="url(#${id})">${base}</g>`+badge;
}
