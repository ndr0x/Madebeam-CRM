export type MeddicKey='metrics'|'economicBuyer'|'decisionCriteria'|'decisionProcess'|'identifyPain'|'champion';
export type MeddicState='unknown'|'exploring'|'confirmed'|'disproved';
export type MeddicEvidence={state:MeddicState;note:string;source?:string;updatedAt:string};
export type MeddicAssessment=Partial<Record<MeddicKey,MeddicEvidence>>;
export const MEDDIC_FIELDS:{key:MeddicKey;initial:string;title:string;prompt:string}[]=[
 {key:'metrics',initial:'M',title:'Metrics',prompt:'Page volume, delays, production costs, measurable conversion impact'},
 {key:'economicBuyer',initial:'E',title:'Economic buyer',prompt:'Who approves the pilot or ongoing spend?'},
 {key:'decisionCriteria',initial:'D',title:'Decision criteria',prompt:'What matters in choosing an external production partner?'},
 {key:'decisionProcess',initial:'D',title:'Decision process',prompt:'Stakeholders, approvals and purchasing steps'},
 {key:'identifyPain',initial:'I',title:'Identify pain',prompt:'Verified bottleneck, consequence and urgency'},
 {key:'champion',initial:'C',title:'Champion',prompt:'An advocate able to carry the case internally'}
];
export function confirmedMeddic(meddic?:MeddicAssessment){return MEDDIC_FIELDS.filter(field=>meddic?.[field.key]?.state==='confirmed'&&Boolean(meddic[field.key]?.note.trim())).length}
export function validateMeddicEvidence(value:MeddicEvidence){return value.state!=='confirmed'||value.note.trim().length>=5}
