/** Shareable frontend-only opportunity deep links. */
export const opportunityHref=(id:string)=>`#/opportunities/${encodeURIComponent(id)}`;
export const parseOpportunityHref=(hash:string):string|null=>{
 const matched=/^#\/opportunities\/([^/?#]+)$/.exec(hash);
 if(!matched)return null;
 try{return decodeURIComponent(matched[1])||null}catch{return null}
};
