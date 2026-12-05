/**
 * Minimal self-hosted UI utility icons.
 * These keep the CRM usable when an external icon package cannot resolve.
 * All icons use the existing 24px viewBox, currentColor and inherited SVG props.
 * The owner-provided custom icon registry is unchanged.
 */
import type { ReactNode, SVGProps } from 'react';

type BasicIconProps = Omit<SVGProps<SVGSVGElement>, 'stroke'> & {
  size?: number | string;
  stroke?: number;
};

function basicIcon(name: string, content: ReactNode) {
  function BasicIcon({ size = 24, stroke = 1.8, children, ...props }: BasicIconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={props['aria-label'] ? undefined : true}
        {...props}
      >
        {content}{children}
      </svg>
    );
  }
  BasicIcon.displayName = name;
  return BasicIcon;
}

export const IconArrowDown = basicIcon('IconArrowDown', <><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></>);
export const IconArrowRight = basicIcon('IconArrowRight', <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>);
export const IconArrowUp = basicIcon('IconArrowUp', <><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></>);
export const IconCheck = basicIcon('IconCheck', <path d="m5 12 4.5 4.5L19 7"/>);
export const IconChevronDown = basicIcon('IconChevronDown', <path d="m6 9 6 6 6-6"/>);
export const IconChevronLeft = basicIcon('IconChevronLeft', <path d="m15 6-6 6 6 6"/>);
export const IconChevronRight = basicIcon('IconChevronRight', <path d="m9 6 6 6-6 6"/>);
export const IconExternalLink = basicIcon('IconExternalLink', <><path d="M13 5h6v6"/><path d="m19 5-9 9"/><path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></>);
export const IconPhoneIncoming = basicIcon('IconPhoneIncoming', <><path d="M19 15.2v2.9a1.5 1.5 0 0 1-1.6 1.5A15.4 15.4 0 0 1 4.4 6.6 1.5 1.5 0 0 1 5.9 5h3a1.5 1.5 0 0 1 1.4 1.1l.6 2.4a1.5 1.5 0 0 1-.4 1.5L9 11.4a12 12 0 0 0 3.6 3.6l1.5-1.5a1.5 1.5 0 0 1 1.5-.4l2.3.7a1.5 1.5 0 0 1 1.1 1.4Z"/><path d="M14 5h5v5"/><path d="m19 5-5 5"/></>);
export const IconPhoneOff = basicIcon('IconPhoneOff', <><path d="M5 5 19 19"/><path d="M9.2 5H6a1.5 1.5 0 0 0-1.5 1.6A15.4 15.4 0 0 0 17.4 19.5a1.5 1.5 0 0 0 1.6-1.5v-3a1.5 1.5 0 0 0-1.1-1.4l-2.3-.7a1.5 1.5 0 0 0-1.5.4L12.7 15a11.8 11.8 0 0 1-3.6-3.6l1.4-1.4"/></>);
export const IconPhoneX = basicIcon('IconPhoneX', <><path d="M18 15.6v2.5a1.5 1.5 0 0 1-1.6 1.5A15.4 15.4 0 0 1 4.5 6.6 1.5 1.5 0 0 1 6 5h2.6A1.5 1.5 0 0 1 10 6.1l.6 2.4a1.5 1.5 0 0 1-.4 1.5L8.8 11.4a12 12 0 0 0 3.8 3.8l1.4-1.4a1.5 1.5 0 0 1 1.5-.4l1.5.5"/><path d="m16 5 5 5M21 5l-5 5"/></>);
export const IconPlus = basicIcon('IconPlus', <path d="M12 5v14M5 12h14"/>);
export const IconShieldCheck = basicIcon('IconShieldCheck', <><path d="M12 3.5c2.5 2 5.5 2.3 7 2.7v5.4c0 4.2-2.4 7.3-7 9-4.6-1.7-7-4.8-7-9V6.2c1.5-.4 4.5-.7 7-2.7Z"/><path d="m9 12 2 2 4-4"/></>);
export const IconUser = basicIcon('IconUser', <><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20v-1.4a6.5 6.5 0 0 1 13 0V20"/></>);
export const IconUsers = basicIcon('IconUsers', <><circle cx="9.5" cy="8.5" r="3"/><path d="M3.8 19.5v-1.2a5.7 5.7 0 0 1 11.4 0v1.2"/><path d="M16 5.5a3 3 0 0 1 0 6"/><path d="M18 14a5 5 0 0 1 2.4 4.3v1.2"/></>);
export const IconX = basicIcon('IconX', <path d="M6 6l12 12M18 6 6 18"/>);
