import {crmRequest} from '../../../madebeam-runtime';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>crmRequest(request);
export const POST=GET;
