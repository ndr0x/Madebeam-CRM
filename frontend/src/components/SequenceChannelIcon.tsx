import type { SequenceChannel } from '../lib/sequences';
import { IconPhone, IconMail, IconTasksActivities } from './product-icons';
import linkedinLogo from '../assets/brands/linkedin-logo.svg';
/** The official-style LinkedIn square 'in' brand mark, not the CRM's outline icon. */
export function SequenceChannelIcon({channel,size=20}:{channel:SequenceChannel;size?:number}){
 if(channel==='linkedin')return <img className="mb-linkedin-brand" src={linkedinLogo} width={size} height={size} alt="LinkedIn" draggable={false}/>;
 if(channel==='call')return <IconPhone size={size} stroke={1.8}/>;
 if(channel==='email')return <IconMail size={size} stroke={1.8}/>;
 return <IconTasksActivities size={size}/>;
}
