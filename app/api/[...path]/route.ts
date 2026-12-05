import {crmRequest} from '../../madebeam-runtime';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>crmRequest(request);
export const POST=GET;export const PUT=GET;export const PATCH=GET;export const DELETE=GET;export const HEAD=GET;
