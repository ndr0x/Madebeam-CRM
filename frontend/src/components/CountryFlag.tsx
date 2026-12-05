import React from 'react';
import usFlag from '../assets/flags/us.svg';
import gbFlag from '../assets/flags/gb.svg';
import caFlag from '../assets/flags/ca.svg';
import {countryEmoji,countryName} from '../lib/records';
const art:Record<string,string>={US:usFlag,GB:gbFlag,CA:caFlag};
export function CountryFlag({code,size=24}:{code?:string;size?:number}){
 const id=(code||'').toUpperCase().replace('UK','GB');
 if(!id)return null;
 return art[id]?<img src={art[id]} width={size} height={size} alt={`${countryName(id)} flag`} title={countryName(id)} className="mb-country-flag"/>:
 <span role="img" aria-label={`${countryName(id)} flag`} title={countryName(id)} style={{fontSize:size*.65,lineHeight:1,width:size,height:size,display:'inline-grid',placeItems:'center'}}>{countryEmoji(id)}</span>;
}
