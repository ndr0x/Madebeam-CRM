import React from 'react';

/** Madebeam's supplied 24×24 upload-cloud artwork. */
export function UploadCloudIcon({size=24,...props}:{size?:number}&Omit<React.SVGProps<SVGSVGElement>,'width'|'height'>){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
  <path d="M7.39994 16.85H16.4999C17.2114 16.857 17.898 16.588 18.4153 16.0995C18.9326 15.611 19.2405 14.9409 19.2741 14.2302C19.3078 13.5194 19.0647 12.8233 18.5958 12.2881C18.127 11.7529 17.4689 11.4202 16.7599 11.36C16.6359 10.5639 16.2653 9.82672 15.7002 9.25239C15.1351 8.67806 14.4041 8.29548 13.6101 8.15855C12.8162 8.02162 11.9992 8.13724 11.2744 8.48911C10.5496 8.84099 9.95345 9.41139 9.56994 10.12C8.67749 9.83221 7.70728 9.91076 6.87274 10.3383C6.0382 10.7659 5.4077 11.5075 5.11994 12.4C4.83218 13.2924 4.91073 14.2626 5.33832 15.0972C5.7659 15.9317 6.50749 16.5622 7.39994 16.85Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"/>
 </svg>;
}
