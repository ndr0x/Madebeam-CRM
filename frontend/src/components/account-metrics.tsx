import type { CSSProperties } from 'react';
import type { AccountMetrics } from '../lib/account-metrics';
import { ATTEMPT_CADENCE_TARGET } from '../lib/account-metrics';
import { scoreBand, scoreBandLabel } from '../lib/score-ring';
import { IconHandshake } from './product-icons';
import './account-metrics.css';

const filledDashes=(value:number,scale:number)=>Math.min(5,Math.max(0,Math.ceil(value/scale*5)));

function DashMeter({fill,color,label}:{fill:number;color:string;label:string}){
  return <span className="mb-dash-meter" role="img" aria-label={label}>
    {Array.from({length:5},(_,i)=><span key={i} className={i<fill?'is-active':''} style={{'--dash-accent':color} as CSSProperties}/>)}
  </span>;
}

/** Actual logged calls across ALL people at the account; ten is a visual reference only. */
export function AttemptsField({metrics,compact=false,showIcon=true}:{metrics:AccountMetrics;compact?:boolean;showIcon?:boolean}){
 const attempts=metrics.attempts;
 const color=attempts>=9?'#f06460':attempts>=7?'#f1b43b':'#3487f5';
 const label=`${attempts} logged calling attempt${attempts===1?'':'s'} for this account. Cadence reference: ${ATTEMPT_CADENCE_TARGET}, not a hard limit.${metrics.lastAttemptAt?` Latest: ${new Date(metrics.lastAttemptAt).toLocaleDateString('en-US')}.`:''}`;
 return <div className={`mb-account-attempts ${compact?'is-compact':''} ${showIcon?'':'without-icon'}`} title={label} aria-label={label}>
    <span className="mb-account-attempts-main">{showIcon&&<IconHandshake size={17}/>}<span>{attempts}<span className="mb-account-attempts-target">/{ATTEMPT_CADENCE_TARGET}</span></span></span>
    <DashMeter fill={filledDashes(attempts,ATTEMPT_CADENCE_TARGET)} color={color} label={`${Math.min(attempts,ATTEMPT_CADENCE_TARGET)} of ${ATTEMPT_CADENCE_TARGET} cadence steps`}/>
  </div>;
}

/** Compact circular priority indicator. Attempt cadence alone retains five-dash bars. */
export function ScoreField({metrics,compact=false}:{metrics:AccountMetrics;compact?:boolean}){
 const {score,breakdown}=metrics;
 const band=scoreBand(score);
 const breakdownTitle=score===null?'Do not call: excluded from scoring.':
  `Operating priority score ${score}/100 (${scoreBandLabel(band)}; not a conversion probability)\nICP tier ${breakdown.accountFit}/35 · Role ${breakdown.decisionMakerAccess}/10\nRecorded engagement ${breakdown.recordedEngagement}/25 · Pipeline ${breakdown.pipelineProgress}/20\nData readiness ${breakdown.dataReadiness}/10`;
 // SVG geometry remains constant as the actual score and accent change.
 const radius=16;
 const circumference=2*Math.PI*radius;
 const progress=Math.min(100,Math.max(0,score??0));
 const progressVars={
  '--mb-score-circumference':circumference,
  '--mb-score-offset':circumference*(1-progress/100),
 } as CSSProperties;
 return <div className={`mb-account-score ${compact?'is-compact':''}`} title={breakdownTitle} role="img" aria-label={breakdownTitle}>
    <span className="mb-score-ring" data-band={band}>
      <svg className="mb-score-ring-svg" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <circle className="mb-score-ring-track" cx="20" cy="20" r={radius}/>
        {score!==null&&score>0&&<circle key={`progress-${score}`} className="mb-score-ring-progress" cx="20" cy="20" r={radius} style={progressVars}/>}
      </svg>
      <span className="mb-score-ring-value" aria-hidden="true">{score===null?'—':score}</span>
    </span>
  </div>;
}
