// Color is reserved for the meaning of a record or signal, never its navigation category.
const tones={
  New:'gray',Lead:'gray',Draft:'gray',Inactive:'gray',Unqualified:'gray',Canceled:'gray',Cancelled:'gray','No answer':'gray','Not interested':'gray',
  Contacted:'amber',Negotiation:'amber',Voicemail:'amber',Busy:'amber',Ringing:'amber',Calling:'amber','Wrap-up':'amber',
  Qualified:'green',Won:'green','Meeting booked':'green',Done:'gray',Completed:'gray',
  Proposal:'purple',Meeting:'purple',Call:'teal',Connected:'teal','in-progress':'teal',connecting:'gray',ringing:'amber',busy:'amber',failed:'red','no-answer':'gray',canceled:'gray',completed:'gray',
  'Follow-up':'amber',Focus:'rose',Failed:'red',Overdue:'red',Blocked:'red','Do not call':'red'
};
export const semanticTone=value=>tones[value]||'gray';
export const semanticClass=value=>'semantic-'+semanticTone(value);
