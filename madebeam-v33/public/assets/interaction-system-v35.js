/* Native component primitives. Host supplies data and commit callbacks; no network/storage access. */
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Iconoir official SVG subset, MIT. See docs/interaction-v35/ICONOIR-LICENSE.txt.
export const iconSources = Object.freeze({
 "plus": "plus",
 "minus": "minus",
 "close": "xmark",
 "check": "check",
 "chevron": "nav-arrow-down",
 "right": "nav-arrow-right",
 "left": "nav-arrow-left",
 "search": "search",
 "arrow": "arrow-right",
 "external": "open-new-window",
 "more": "more-horiz",
 "calendar": "calendar",
 "clock": "clock",
 "filter": "filter-list",
 "sort": "sort-down",
 "columns": "table-2-columns",
 "list": "list",
 "note": "notes",
 "user": "user",
 "building": "building",
 "phone": "phone",
 "mail": "mail",
 "settings": "settings",
 "trash": "trash",
 "attach": "attachment",
 "upload": "upload",
 "at": "at-sign",
 "smile": "emoji",
 "grip": "drag",
 "info": "info-circle",
 "globe": "globe",
 "up": "nav-arrow-up",
 "down": "nav-arrow-down",
 "beam": "code",
 "lock": "lock",
 "star": "star",
 "cash": "lot-of-cash"
});
const symbols = {
 "plus": "<path d=\"M6 12H12M18 12H12M12 12V6M12 12V18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "minus": "<path d=\"M6 12H18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "close": "<path d=\"M6.75827 17.2426L12.0009 12M17.2435 6.75736L12.0009 12M12.0009 12L6.75827 6.75736M12.0009 12L17.2435 17.2426\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "check": "<path d=\"M5 13L9 17L19 7\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "chevron": "<path d=\"M6 9L12 15L18 9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "right": "<path d=\"M9 6L15 12L9 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "left": "<path d=\"M15 6L9 12L15 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "search": "<path d=\"M17 17L21 21\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M3 11C3 15.4183 6.58172 19 11 19C13.213 19 15.2161 18.1015 16.6644 16.6493C18.1077 15.2022 19 13.2053 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "arrow": "<path d=\"M3 12L21 12M21 12L12.5 3.5M21 12L12.5 20.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "external": "<path d=\"M21 3L15 3M21 3L12 12M21 3V9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 13V19C21 20.1046 20.1046 21 19 21H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H11\" stroke=\"currentColor\" stroke-linecap=\"round\"/>",
 "more": "<path d=\"M20 12.5C20.2761 12.5 20.5 12.2761 20.5 12C20.5 11.7239 20.2761 11.5 20 11.5C19.7239 11.5 19.5 11.7239 19.5 12C19.5 12.2761 19.7239 12.5 20 12.5Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12.5C12.2761 12.5 12.5 12.2761 12.5 12C12.5 11.7239 12.2761 11.5 12 11.5C11.7239 11.5 11.5 11.7239 11.5 12C11.5 12.2761 11.7239 12.5 12 12.5Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4 12.5C4.27614 12.5 4.5 12.2761 4.5 12C4.5 11.7239 4.27614 11.5 4 11.5C3.72386 11.5 3.5 11.7239 3.5 12C3.5 12.2761 3.72386 12.5 4 12.5Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "calendar": "<path d=\"M15 4V2M15 4V6M15 4H10.5M3 10V19C3 20.1046 3.89543 21 5 21H19C20.1046 21 21 20.1046 21 19V10H3Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M3 10V6C3 4.89543 3.89543 4 5 4H7\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7 2V6\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 10V6C21 4.89543 20.1046 4 19 4H18.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "clock": "<path d=\"M12 6L12 12L18 12\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "filter": "<path d=\"M3 6H21\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7 12L17 12\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M11 18L13 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "sort": "<path d=\"M14 10L2 10\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10 14H2\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 18H2\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M18 6L2 6\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19 10V20M19 20L22 17M19 20L16 17\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "columns": "<path d=\"M3 20.4V3.6C3 3.26863 3.26863 3 3.6 3H20.4C20.7314 3 21 3.26863 21 3.6V20.4C21 20.7314 20.7314 21 20.4 21H3.6C3.26863 21 3 20.7314 3 20.4Z\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M3 16.5H21\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M3 12H21\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M21 7.5H3\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M12 21V3\" stroke=\"currentColor\" stroke-width=\"2\"/>",
 "list": "<path d=\"M8 6L20 6\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4 6.01L4.01 5.99889\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4 12.01L4.01 11.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4 18.01L4.01 17.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 12L20 12\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 18L20 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "note": "<path d=\"M8 14L16 14\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 10L10 10\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 18L12 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10 3H6C4.89543 3 4 3.89543 4 5V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V5C20 3.89543 19.1046 3 18 3H14.5M10 3V1M10 3V5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "user": "<path d=\"M5 20V19C5 15.134 8.13401 12 12 12V12C15.866 12 19 15.134 19 19V20\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12C14.2091 12 16 10.2091 16 8C16 5.79086 14.2091 4 12 4C9.79086 4 8 5.79086 8 8C8 10.2091 9.79086 12 12 12Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "building": "<path d=\"M10 9.01L10.01 8.99889\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 9.01L14.01 8.99889\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10 13.01L10.01 12.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 13.01L14.01 12.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M10 17.01L10.01 16.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 17.01L14.01 16.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6 20.4V5.6C6 5.26863 6.26863 5 6.6 5H12V3.6C12 3.26863 12.2686 3 12.6 3H17.4C17.7314 3 18 3.26863 18 3.6V20.4C18 20.7314 17.7314 21 17.4 21H6.6C6.26863 21 6 20.7314 6 20.4Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "phone": "<path d=\"M18.1182 14.702L14 15.5C11.2183 14.1038 9.5 12.5 8.5 10L9.26995 5.8699L7.81452 2L4.0636 2C2.93605 2 2.04814 2.93178 2.21654 4.04668C2.63695 6.83 3.87653 11.8765 7.5 15.5C11.3052 19.3052 16.7857 20.9564 19.802 21.6127C20.9668 21.8662 22 20.9575 22 19.7655L22 16.1812L18.1182 14.702Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "mail": "<path d=\"M7 9L12 12.5L17 9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M2 17V7C2 5.89543 2.89543 5 4 5H20C21.1046 5 22 5.89543 22 7V17C22 18.1046 21.1046 19 20 19H4C2.89543 19 2 18.1046 2 17Z\" stroke=\"currentColor\" stroke-width=\"2\"/>",
 "settings": "<path d=\"M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19.6224 10.3954L18.5247 7.7448L20 6L18 4L16.2647 5.48295L13.5578 4.36974L12.9353 2H10.981L10.3491 4.40113L7.70441 5.51596L6 4L4 6L5.45337 7.78885L4.3725 10.4463L2 11V13L4.40111 13.6555L5.51575 16.2997L4 18L6 20L7.79116 18.5403L10.397 19.6123L11 22H13L13.6045 19.6132L16.2551 18.5155C16.6969 18.8313 18 20 18 20L20 18L18.5159 16.2494L19.6139 13.598L21.9999 12.9772L22 11L19.6224 10.3954Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "trash": "<path d=\"M20 9L18.005 20.3463C17.8369 21.3026 17.0062 22 16.0353 22H7.96474C6.99379 22 6.1631 21.3026 5.99496 20.3463L4 9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 6L15.375 6M3 6L8.625 6M8.625 6V4C8.625 2.89543 9.52043 2 10.625 2H13.375C14.4796 2 15.375 2.89543 15.375 4V6M8.625 6L15.375 6\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "attach": "<path d=\"M21.4383 11.6622L12.2483 20.8522C11.1225 21.9781 9.59552 22.6106 8.00334 22.6106C6.41115 22.6106 4.88418 21.9781 3.75834 20.8522C2.63249 19.7264 2 18.1994 2 16.6072C2 15.015 2.63249 13.4881 3.75834 12.3622L12.9483 3.17222C13.6989 2.42166 14.7169 2 15.7783 2C16.8398 2 17.8578 2.42166 18.6083 3.17222C19.3589 3.92279 19.7806 4.94077 19.7806 6.00222C19.7806 7.06368 19.3589 8.08166 18.6083 8.83222L9.40834 18.0222C9.03306 18.3975 8.52406 18.6083 7.99334 18.6083C7.46261 18.6083 6.95362 18.3975 6.57834 18.0222C6.20306 17.6469 5.99222 17.138 5.99222 16.6072C5.99222 16.0765 6.20306 15.5675 6.57834 15.1922L15.0683 6.71222\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "upload": "<path d=\"M6 20L18 20\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 16V4M12 4L15.5 7.5M12 4L8.5 7.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "at": "<path d=\"M17.5 19.1245C15.9791 20.3003 14.0712 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12C21 17.5 15 17.5 15 14C15 12 15 8 15 8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15 12V10.5C15 9.11929 13.6569 8 12 8C10.3431 8 9 9.11929 9 10.5V12\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15 12V13.5C15 14.8807 13.6569 16 12 16C10.3431 16 9 14.8807 9 13.5V12\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "smile": "<path d=\"M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M16.5 14.5C16.5 14.5 15 16.5 12 16.5C9 16.5 7.5 14.5 7.5 14.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15.5 9C15.2239 9 15 8.77614 15 8.5C15 8.22386 15.2239 8 15.5 8C15.7761 8 16 8.22386 16 8.5C16 8.77614 15.7761 9 15.5 9Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8.5 9C8.22386 9 8 8.77614 8 8.5C8 8.22386 8.22386 8 8.5 8C8.77614 8 9 8.22386 9 8.5C9 8.77614 8.77614 9 8.5 9Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "grip": "<path d=\"M12 12L4 4M4 4V8M4 4H8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12L20 4M20 4V8M20 4H16\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12L4 20M4 20V16M4 20H8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 12L20 20M20 20V16M20 20H16\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "info": "<path d=\"M12 11.5V16.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 7.51L12.01 7.49889\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "globe": "<path d=\"M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M2.5 12.5L8 14.5L7 18L8 21\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M17 20.5L16.5 18L14 17V13.5L17 12.5L21.5 13\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19 5.5L18.5 7L15 7.5V10.5L17.5 9.5H19.5L21.5 10.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M2.5 10.5L5 8.5L7.5 8L9.5 5L8.5 3\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "up": "<path d=\"M6 15L12 9L18 15\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "down": "<path d=\"M6 9L12 15L18 9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "beam": "<path d=\"M13.5 6L10 18.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6.5 8.5L3 12L6.5 15.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M17.5 8.5L21 12L17.5 15.5\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "lock": "<path d=\"M16 12H17.4C17.7314 12 18 12.2686 18 12.6V19.4C18 19.7314 17.7314 20 17.4 20H6.6C6.26863 20 6 19.7314 6 19.4V12.6C6 12.2686 6.26863 12 6.6 12H8M16 12V8C16 6.66667 15.2 4 12 4C8.8 4 8 6.66667 8 8V12M16 12H8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "star": "<path d=\"M8.58737 8.23597L11.1849 3.00376C11.5183 2.33208 12.4817 2.33208 12.8151 3.00376L15.4126 8.23597L21.2215 9.08017C21.9668 9.18848 22.2638 10.0994 21.7243 10.6219L17.5217 14.6918L18.5135 20.4414C18.6409 21.1798 17.8614 21.7428 17.1945 21.3941L12 18.678L6.80547 21.3941C6.1386 21.7428 5.35909 21.1798 5.48645 20.4414L6.47825 14.6918L2.27575 10.6219C1.73617 10.0994 2.03322 9.18848 2.77852 9.08017L8.58737 8.23597Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
 "cash": "<path d=\"M4 18V10C4 8.89543 4.89543 8 6 8H11.2H14.8H20C21.1046 8 22 8.89543 22 10V18C22 19.1046 21.1046 20 20 20H14.8H11.2H6C4.89543 20 4 19.1046 4 18Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M18.5 14.01L18.51 13.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M7.5 14.01L7.51 13.9989\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4 16H3C1.89543 16 1 15.1046 1 14V6C1 4.89543 1.89543 4 3 4H17C18.1046 4 19 4.89543 19 6V8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M13 16C11.8954 16 11 15.1046 11 14C11 12.8954 11.8954 12 13 12C14.1046 12 15 12.8954 15 14C15 15.1046 14.1046 16 13 16Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"
};
Object.assign(symbols,{"folder":"<path d=\"M2 11V4.6C2 4.26863 2.26863 4 2.6 4H8.77805C8.92127 4 9.05977 4.05124 9.16852 4.14445L12.3315 6.85555C12.4402 6.94876 12.5787 7 12.722 7H21.4C21.7314 7 22 7.26863 22 7.6V11M2 11V19.4C2 19.7314 2.26863 20 2.6 20H21.4C21.7314 20 22 19.7314 22 19.4V11M2 11H22\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>","domain-globe":"<path d=\"M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22M13 2.04932C13 2.04932 16 5.99994 16 11.9999M11 21.9506C11 21.9506 8 17.9999 8 11.9999C8 5.99994 11 2.04932 11 2.04932M2.62964 15.5H12M2.62964 8.5H21.3704\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M21.8789 17.9174C22.3727 18.2211 22.3423 18.9604 21.8337 19.0181L19.2671 19.309L18.1159 21.6213C17.8878 22.0795 17.1827 21.8552 17.0661 21.2873L15.8108 15.1713C15.7123 14.6913 16.1437 14.3892 16.561 14.646L21.8789 17.9174Z\"/>"});
symbols['star-filled']=symbols.star.replace('<path ','<path fill="currentColor" ');
const preserved = {
 "company-picker":"M3 14V2h10v12M1 14h14M6 5h.01M10 5h.01M6 8h.01M10 8h.01M7 14v-3h2v3",
 "board":"M2 3h5v10H2V3Zm7 0h5v7H9V3Z"
};
const suppliedBoardGlyph="<rect fill=\"currentColor\" stroke=\"none\" x=\"1\" y=\"1.5\" width=\"4\" height=\"13\" rx=\"1.4\"/><rect fill=\"currentColor\" stroke=\"none\" x=\"6\" y=\"1.5\" width=\"4\" height=\"8\" rx=\"1.4\"/><rect fill=\"currentColor\" stroke=\"none\" x=\"11\" y=\"1.5\" width=\"4\" height=\"10.5\" rx=\"1.4\"/>";
export function icon(name) { if(name==='note')return '<svg class="m35-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-icon="note" data-icon-source="user-supplied"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M13 20l7 -7"/><path d="M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7"/></svg>'; const legacy=preserved[name]; return `<svg class="m35-icon" width="16" height="16" viewBox="0 0 ${legacy?16:24} ${legacy?16:24}" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false" data-icon="${escapeHTML(name)}" data-icon-source="${['board','folder','domain-globe','star-filled'].includes(name)?'user-supplied':legacy?'preserved':'iconoir'}">${name==='board'?suppliedBoardGlyph:legacy?`<path d="${legacy}"/>`:(symbols[name]||symbols.note)}</svg>`; }
export const icons = Object.freeze([...Object.keys(symbols),...Object.keys(preserved)]);
let serial = 0;
const nextId = prefix => `m35-${prefix}-${++serial}`;
const focusables = root => [...root.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex="0"],summary')].filter(e => e.tabIndex>=0 && !e.closest('[hidden],[inert]') && e.getClientRects().length);

export class OverlayManager {
 constructor(doc = document) {
  this.document=doc;this.stack=[];this.inertBefore=new Map();
  this.keyHandler=e=>this.keydown(e);this.pointerHandler=e=>this.pointerdown(e);this.reposition=()=>this.stack.forEach(h=>this.position(h));
  doc.addEventListener('keydown',this.keyHandler,true);doc.addEventListener('pointerdown',this.pointerHandler,true);
  doc.defaultView.addEventListener('resize',this.reposition);doc.addEventListener('scroll',this.reposition,true);
 }
 open({trigger=null,kind='popover',label='',content='',width=260,anchor=null,align='start',placement='bottom',initialFocus=true,beforeClose=null,onClose=null,returnFocus=null}={}) {
  const doc=this.document,root=doc.createElement('div'),element=doc.createElement('div');
  const modal=['dialog','drawer','command','confirmation'].includes(kind),tooltip=kind==='tooltip';
  root.className=`mb35 m35-overlay-root${modal?' is-modal':''}${kind==='drawer'?' drawer-layer':''}`;
  root.style.zIndex=String(1000+this.stack.length*10);root.dataset.m35Overlay=kind;
  element.className=modal?`m35-dialog${kind==='drawer'?' m35-drawer':''}${kind==='command'?' m35-command':''}`:`m35-popover${tooltip?' m35-tooltip':''}`;
  element.id=nextId('overlay');element.tabIndex=-1; element.setAttribute('role',tooltip?'tooltip':modal?(kind==='confirmation'?'alertdialog':'dialog'):'presentation');
  if(label)element.setAttribute('aria-label',label);if(modal)element.setAttribute('aria-modal','true');
  if(typeof content==='string')element.innerHTML=content;else element.append(content);
  if(!modal)element.style.width=`${width}px`;root.append(element);doc.body.append(root);
  const handle={root,element,trigger,kind,modal,tooltip,width,anchor,align,placement,beforeClose,onClose,returnFocus,previous:doc.activeElement,close:reason=>this.close(handle,reason)};
  this.stack.push(handle);this.syncInert();this.position(handle);
  if(trigger&&!tooltip){trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',element.id);}
  if(tooltip&&trigger){handle.previousDescription=trigger.getAttribute('aria-describedby');trigger.setAttribute('aria-describedby',[handle.previousDescription,element.id].filter(Boolean).join(' '));}
  root.addEventListener('click',e=>{if(e.target.closest('[data-m35-close]'))handle.close('button');});
  if(typeof ResizeObserver!=='undefined'&&!modal){handle.observer=new ResizeObserver(()=>this.position(handle));handle.observer.observe(element);}
  if(!tooltip&&initialFocus)queueMicrotask(()=>{if(!this.stack.includes(handle))return;const target=typeof initialFocus==='string'?element.querySelector(initialFocus):focusables(element)[0];(target||element).focus({preventScroll:true});});
  return handle;
 }
 position(h) {
  if(h.modal)return;
  const win=this.document.defaultView,margin=12,gap=6,viewportWidth=this.document.documentElement.clientWidth||win.innerWidth,viewportHeight=this.document.documentElement.clientHeight||win.innerHeight;
  h.element.style.width=`${Math.min(h.width,viewportWidth-margin*2)}px`;
  const box=h.element.getBoundingClientRect(),anchor=h.anchor||h.trigger?.getBoundingClientRect();if(!anchor)return;
  const point='x'in anchor&&!('bottom'in anchor);let left=point?anchor.x:(h.align==='end'?anchor.right-box.width:anchor.left);const bottom=point?anchor.y:anchor.bottom,topAnchor=point?anchor.y:anchor.top;
  const above=topAnchor-margin,below=viewportHeight-bottom-margin;
  let top=bottom+gap;if(box.height+gap>below&&above>below)top=topAnchor-box.height-gap;
  if(h.placement==='right'&&!point){left=anchor.right+gap;if(left+box.width>viewportWidth-margin)left=anchor.left-box.width-gap;top=anchor.top;}
  h.element.style.left=`${Math.max(margin,Math.min(left,viewportWidth-box.width-margin))}px`;
  h.element.style.top=`${Math.max(margin,Math.min(top,viewportHeight-box.height-margin))}px`;
  h.element.style.maxHeight=`${viewportHeight-margin*2}px`;
 }
 close(h,reason='dismiss') {
  const index=this.stack.indexOf(h);if(index<0)return false;
  if(h.beforeClose?.(reason)===false)return false;
  if(!h.tooltip)for(const child of this.stack.slice(index+1).reverse())if(!this.close(child,'parent'))return false;
  this.stack.splice(this.stack.indexOf(h),1);h.observer?.disconnect();h.root.remove();
  if(h.trigger&&!h.tooltip){h.trigger.setAttribute('aria-expanded','false');h.trigger.removeAttribute('aria-controls');}
  if(h.trigger&&h.tooltip){if(h.previousDescription)h.trigger.setAttribute('aria-describedby',h.previousDescription);else h.trigger.removeAttribute('aria-describedby');}
  this.syncInert();h.onClose?.(reason);
  if(!h.tooltip&&!['parent','replace','destroy'].includes(reason)){const resolved=h.returnFocus?.();const target=resolved?.isConnected?resolved:h.trigger?.isConnected?h.trigger:h.previous?.isConnected?h.previous:null;target?.focus({preventScroll:true});}
  return true;
 }
 syncInert() {
  const lastModal=this.stack.findLastIndex(h=>h.modal);
  if(lastModal>=0&&!this.scrollBefore){this.scrollBefore={overflow:this.document.body.style.overflow};this.document.body.style.overflow='hidden';}
  if(lastModal<0&&this.scrollBefore){this.document.body.style.overflow=this.scrollBefore.overflow;this.scrollBefore=null;}
  for(const child of this.document.body.children){
   const overlayIndex=this.stack.findIndex(h=>h.root===child),should=lastModal>=0&&(overlayIndex<0||overlayIndex<lastModal);
   if(should){if(!this.inertBefore.has(child))this.inertBefore.set(child,child.inert);child.inert=true;}
   else if(this.inertBefore.has(child)){child.inert=this.inertBefore.get(child);this.inertBefore.delete(child);}
  }
  for(const [el,old]of this.inertBefore)if(!el.isConnected){el.inert=old;this.inertBefore.delete(el);}
 }
 keydown(e) {
  if(e.key==='Escape')while(this.stack.at(-1)?.tooltip)this.stack.at(-1).close('escape');
  const top=this.stack.at(-1);if(!top)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();top.close('escape');return;}
  if(e.key==='Tab'&&top.isMenu){while(this.stack.at(-1)?.isMenu)this.stack.at(-1).close('tab');}
  else if(e.key==='Tab'&&top.dismissOnTab)top.close('tab');
  const modalIndex=this.stack.findLastIndex(h=>h.modal);
  if(e.key==='Tab'&&modalIndex>=0){const list=this.stack.slice(modalIndex).flatMap(h=>focusables(h.element));if(!list.length){e.preventDefault();this.stack[modalIndex].element.focus();return;}const at=list.indexOf(this.document.activeElement);if(e.shiftKey&&(at<=0)||!e.shiftKey&&(at<0||at===list.length-1)){e.preventDefault();list[e.shiftKey?list.length-1:0].focus();}}
 }
 pointerdown(e) {
  while(this.stack.at(-1)?.tooltip)this.stack.at(-1).close('outside');
  const top=this.stack.at(-1);if(!top)return;if(top.element.contains(e.target)||top.trigger?.contains(e.target))return;
  if(top.isMenu&&!this.stack.some(h=>h.isMenu&&h.element.contains(e.target))){while(this.stack.at(-1)?.isMenu)this.stack.at(-1).close('outside');return;}
  if(!top.modal||e.target===top.root)top.close('outside');
 }
 destroy(){for(const h of [...this.stack].reverse())this.close(h,'destroy');this.document.removeEventListener('keydown',this.keyHandler,true);this.document.removeEventListener('pointerdown',this.pointerHandler,true);this.document.removeEventListener('scroll',this.reposition,true);this.document.defaultView.removeEventListener('resize',this.reposition);}
}

export function openMenu(manager,trigger,{label='Actions',items=[],selected=null,onSelect=()=>{},anchor=null,width=240,placement='bottom'}={}) {
 let handle;const menu=manager.document.createElement('div');menu.setAttribute('role','menu');menu.setAttribute('aria-label',label);
 menu.innerHTML=items.map(item=>item.separator?'<div class="m35-menu-separator" role="separator"></div>':`<button class="m35-menu-item${item.danger?' danger':''}" role="${selected!==null?'menuitemradio':'menuitem'}" ${selected!==null?`aria-checked="${item.id===selected}"`:''} ${item.submenu?'aria-haspopup="menu" aria-expanded="false"':''} data-menu-id="${escapeHTML(item.id)}" ${item.disabled?'disabled':''} tabindex="-1">${icon(item.icon||'note')}<span class="m35-spacer">${escapeHTML(item.label)}${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</span>${item.submenu?icon('right'):selected===item.id?`<span class="m35-checkmark">${icon('check')}</span>`:''}${item.shortcut?`<span class="m35-key">${escapeHTML(item.shortcut)}</span>`:''}</button>`).join('');
 const buttons=()=>[...menu.querySelectorAll('button:not(:disabled)')];
 const activate=button=>{const item=items.find(x=>x.id===button?.dataset.menuId);if(!item||item.disabled)return;if(item.submenu){openMenu(manager,button,{label:item.label,items:item.submenu,onSelect,width,placement:'right'});return;}handle.close('select');while(manager.stack.at(-1)?.isMenu)manager.stack.at(-1).close('select');onSelect(item);};
 menu.addEventListener('click',e=>{const button=e.target.closest('[data-menu-id]');if(button)activate(button);});
 let typed='',last=0;
 menu.addEventListener('keydown',e=>{const list=buttons(),at=list.indexOf(manager.document.activeElement);let target;
  if(e.key==='ArrowDown')target=list[(at+1)%list.length];if(e.key==='ArrowUp')target=list[(at-1+list.length)%list.length];if(e.key==='Home')target=list[0];if(e.key==='End')target=list.at(-1);
  if(e.key==='ArrowRight'){const button=manager.document.activeElement,item=items.find(x=>x.id===button?.dataset.menuId);if(item?.submenu){e.preventDefault();activate(button);}return;}
  if(e.key==='ArrowLeft'&&manager.stack.length>1){e.preventDefault();handle.close('keyboard');return;}
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&e.key!==' '){typed=Date.now()-last>600?e.key:typed+e.key;last=Date.now();target=list.find(b=>b.textContent.trim().toLowerCase().startsWith(typed.toLowerCase()));}
  if(target){e.preventDefault();target.focus();}
 });
 handle=manager.open({trigger,content:menu,label,width,anchor,placement,initialFocus:'button:not(:disabled)'});handle.isMenu=true;return handle;
}

export function openPicker(manager,trigger,{label='Choose record',placeholder='Search records…',source,selected=null,onSelect=()=>{},width=350}={}) {
 const doc=manager.document,content=doc.createElement('div'),listId=nextId('results');let active=-1,items=[],generation=0,controller,handle;
 content.innerHTML=`<div class="m35-picker-search">${icon('search')}<input role="combobox" aria-label="${escapeHTML(label)}" aria-autocomplete="list" aria-expanded="true" aria-controls="${listId}" placeholder="${escapeHTML(placeholder)}" autocomplete="off"></div><div class="m35-picker-results" role="listbox" aria-label="${escapeHTML(label)} results" id="${listId}"></div><div class="m35-sr" role="status" aria-live="polite"></div>`;
 const input=content.querySelector('input'),list=content.querySelector('[role=listbox]'),status=content.querySelector('[role=status]');
 function highlight(index){active=index;input.removeAttribute('aria-activedescendant');for(const [i,button]of [...list.querySelectorAll('[role=option]')].entries()){button.dataset.active=String(i===active);if(i===active){input.setAttribute('aria-activedescendant',button.id);button.scrollIntoView({block:'nearest'});}}}
 async function load(){const current=++generation;controller?.abort();controller=new AbortController();list.setAttribute('aria-busy','true');list.innerHTML='<div class="m35-picker-state"><span class="m35-spinner"></span>Loading records…</div>';input.removeAttribute('aria-activedescendant');
  try{const found=await source(input.value,{signal:controller.signal});if(current!==generation||!manager.stack.includes(handle))return;items=found.filter(x=>!x.hidden);list.removeAttribute('aria-busy');list.innerHTML=items.length?items.map((item,i)=>`<button type="button" role="option" id="${listId}-${i}" aria-selected="${selected===item.id}" class="m35-menu-item" data-result="${i}" ${item.disabled?'disabled aria-disabled="true"':''} tabindex="-1"><span class="m35-avatar">${escapeHTML(item.label.slice(0,1))}</span><span class="m35-spacer">${escapeHTML(item.label)}${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</span>${selected===item.id?icon('check'):''}</button>`).join(''):'<div class="m35-picker-state">No matching records.<span>Try another name or company.</span></div>';status.textContent=`${items.length} results`;highlight(items.findIndex(x=>!x.disabled));manager.position(handle);
  }catch(error){if(controller.signal.aborted||current!==generation)return;items=[];list.removeAttribute('aria-busy');list.innerHTML=`<div class="m35-picker-state error">${icon('info')}<span>${escapeHTML(error.message||'Unable to load records.')}</span><button class="m35-btn" data-retry>Try again</button></div>`;status.textContent='Unable to load results';manager.position(handle);}
 }
 const choose=index=>{const item=items[index];if(!item||item.disabled)return;handle.close('select');onSelect(item);};
 content.addEventListener('click',e=>{if(e.target.closest('[data-retry]')){void load();return;}const result=e.target.closest('[data-result]');if(result)choose(Number(result.dataset.result));});
 input.addEventListener('input',()=>void load());input.addEventListener('keydown',e=>{const allowed=items.map((x,i)=>x.disabled?-1:i).filter(i=>i>=0);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){if(!allowed.length)return;e.preventDefault();let at=allowed.indexOf(active);at=e.key==='Home'?0:e.key==='End'?allowed.length-1:(at+(e.key==='ArrowDown'?1:-1)+allowed.length)%allowed.length;highlight(allowed[at]);}if(e.key==='Enter'){e.preventDefault();choose(active);}});
 handle=manager.open({trigger,label,width,content,onClose:()=>{generation++;controller?.abort();}});handle.dismissOnTab=true;void load();return handle;
}

export function parseClockTime(value){
 const match=/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i.exec(String(value).trim());if(!match)return null;
 let hour=Number(match[1]);const minute=match[2]||'00',period=match[3]?.toLowerCase();
 if(period){if(hour<1||hour>12)return null;hour=hour%12+(period==='pm'?12:0);}else if(hour>23)return null;
 return String(hour).padStart(2,'0')+':'+minute;
}
export function formatClockTime(value){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return '';const hour=Number(value.slice(0,2));return `${hour%12||12}:${value.slice(3)} ${hour>=12?'PM':'AM'}`;}

export function openTimePicker(manager,trigger,{value='',onSelect=()=>{},label='Choose time'}={}){
 const doc=manager.document,content=doc.createElement('div'),listId=nextId('times');let handle,results=[],active=-1;
 content.innerHTML=`<div class="m35-picker-search">${icon('clock')}<input role="combobox" aria-label="Search or enter time" aria-autocomplete="list" aria-expanded="true" aria-controls="${listId}" placeholder="e.g. 10:30 AM or 14:07" autocomplete="off" spellcheck="false"></div><div class="m35-time-options m35-picker-results" role="listbox" aria-label="Times" id="${listId}"></div><p class="m35-time-error m35-error" role="alert" hidden></p><div class="m35-time-hint">15-minute suggestions · enter any minute</div>`;
 const input=content.querySelector('input'),list=content.querySelector('[role=listbox]'),error=content.querySelector('[role=alert]');
 const slots=Array.from({length:96},(_,i)=>`${String(Math.floor(i/4)).padStart(2,'0')}:${String(i%4*15).padStart(2,'0')}`);
 function highlight(index){active=index;input.removeAttribute('aria-activedescendant');[...list.querySelectorAll('[role=option]')].forEach((button,i)=>{button.dataset.active=String(i===active);if(i===active){input.setAttribute('aria-activedescendant',button.id);button.scrollIntoView({block:'nearest'});}});}
 function draw(){const query=input.value.toLowerCase().replace(/\s/g,''),exact=parseClockTime(input.value);error.hidden=true;input.removeAttribute('aria-invalid');results=slots.filter(t=>!query||formatClockTime(t).toLowerCase().replace(/\s/g,'').includes(query)||t.includes(query));
  if(query&&exact)results=[exact,...results.filter(t=>t!==exact)];
  if(!query&&formatClockTime(value)&&!results.includes(value))results=[...results,value].sort();
  list.innerHTML=results.length?results.map((time,i)=>`<button type="button" role="option" id="${listId}-${i}" class="m35-menu-item" aria-selected="${time===value}" data-time-index="${i}" tabindex="-1"><span class="m35-spacer">${formatClockTime(time)}</span>${time===value?icon('check'):''}</button>`).join(''):'<div class="m35-picker-state">No matching times.<span>Enter HH:MM or a time with AM/PM.</span></div>';
  if(handle)manager.position(handle);highlight(query?0:Math.max(0,results.indexOf(value)));
 }
 function choose(){const time=results[active];if(!time){error.hidden=false;error.textContent='Enter a valid time, such as 10:30 AM or 14:07.';input.setAttribute('aria-invalid','true');return;}handle.close('select');onSelect(time);}
 input.addEventListener('input',draw);input.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&results.length){e.preventDefault();highlight(e.key==='Home'?0:e.key==='End'?results.length-1:(active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);}if(e.key==='Enter'){e.preventDefault();choose();}});
 list.addEventListener('click',e=>{const b=e.target.closest('[data-time-index]');if(b){active=Number(b.dataset.timeIndex);choose();}});
 handle=manager.open({trigger,label,width:268,content});handle.element.setAttribute('role','dialog');handle.dismissOnTab=true;draw();return handle;
}

export function parseISODate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const date=new Date(value+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?date:null;}
export const addCalendarDays=(value,days)=>{const date=parseISODate(value);if(!date)throw Error('Use a valid YYYY-MM-DD date.');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);};
export const todayISO=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export function openDatePicker(manager,trigger,{value='',onSelect=()=>{},today=todayISO(),allowClear=true}={}) {
 const doc=manager.document,content=doc.createElement('div');content.className='m35-calendar';let focusDate=parseISODate(value)?value:today,month=focusDate.slice(0,7),handle;
 const choose=value=>{handle.close('select');onSelect(value);};
 function draw(focus=false){const first=month+'-01',date=parseISODate(first),year=date.getUTCFullYear(),m=date.getUTCMonth(),days=new Date(Date.UTC(year,m+1,0)).getUTCDate(),start=(date.getUTCDay()+6)%7;const cells=Array.from({length:Math.ceil((days+start)/7)*7},(_,i)=>{const n=i-start+1;if(n<1||n>days)return '<div role="gridcell"></div>';const iso=month+'-'+String(n).padStart(2,'0');return `<div role="gridcell" aria-selected="${value===iso}"><button type="button" class="m35-day${iso===today?' today':''}" aria-label="${escapeHTML(new Date(iso+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',dateStyle:'full'}))}" aria-pressed="${value===iso}" ${iso===today?'aria-current="date"':''} data-date="${iso}" tabindex="${iso===focusDate?'0':'-1'}">${n}</button></div>`;});
  content.innerHTML=`<input class="m35-input" type="text" inputmode="numeric" maxlength="10" value="${escapeHTML(value)}" aria-label="Enter date (YYYY-MM-DD)" placeholder="YYYY-MM-DD"><p class="m35-error" role="alert" hidden></p><div class="m35-calendar-header"><button class="m35-btn ghost icon" aria-label="Previous month" data-month="-1">${icon('left')}</button><span aria-live="polite">${date.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</span><button class="m35-btn ghost icon" aria-label="Next month" data-month="1">${icon('right')}</button></div><div class="m35-calendar-week" aria-hidden="true">${['M','T','W','T','F','S','S'].map(d=>`<span>${d}</span>`).join('')}</div><div class="m35-calendar-grid" role="grid" aria-label="Choose date">${Array.from({length:cells.length/7},(_,i)=>`<div class="m35-calendar-row" role="row">${cells.slice(i*7,i*7+7).join('')}</div>`).join('')}</div><div class="m35-calendar-shortcuts">${[['Today',today],['Tomorrow',addCalendarDays(today,1)],['Next week',addCalendarDays(today,7)],...(allowClear?[['No date','']]:[])].map(([name,iso])=>`<button class="m35-menu-item" data-date="${iso}">${icon(name==='No date'?'close':'calendar')} ${name}</button>`).join('')}</div>`;
  if(focus)content.querySelector(`[data-date="${focusDate}"]`)?.focus();
 }
 content.addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;if(button.dataset.date!==undefined){choose(button.dataset.date);return;}if(button.dataset.month){const d=parseISODate(month+'-01');d.setUTCMonth(d.getUTCMonth()+Number(button.dataset.month));month=d.toISOString().slice(0,7);focusDate=month+'-01';draw(true);}});
 content.addEventListener('keydown',e=>{if(e.target.tagName!=='INPUT'||e.key!=='Enter')return;e.preventDefault();if(parseISODate(e.target.value)){choose(e.target.value);return;}e.target.setAttribute('aria-invalid','true');const error=content.querySelector('[role=alert]');error.hidden=false;error.textContent='Use a valid YYYY-MM-DD date.';});
 content.addEventListener('keydown',e=>{const b=e.target.closest('.m35-day');if(!b)return;const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};let next;if(e.key in offsets)next=addCalendarDays(b.dataset.date,offsets[e.key]);if(e.key==='Home')next=addCalendarDays(b.dataset.date,-((parseISODate(b.dataset.date).getUTCDay()+6)%7));if(e.key==='End')next=addCalendarDays(b.dataset.date,6-((parseISODate(b.dataset.date).getUTCDay()+6)%7));if(e.key==='PageDown'||e.key==='PageUp'){const d=parseISODate(month+'-01');d.setUTCMonth(d.getUTCMonth()+(e.key==='PageDown'?1:-1));next=d.toISOString().slice(0,10);}if(next){e.preventDefault();focusDate=next;month=next.slice(0,7);draw(true);}});
 draw();handle=manager.open({trigger,label:'Choose date',content,width:268});handle.element.classList.add('m35-calendar-shell');handle.element.style.padding='0';return handle;
}

export function instantToWall(instant,timeZone){const date=new Date(instant);if(!Number.isFinite(+date))throw Error('Invalid timestamp.');const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};}
/* Returns both occurrences of an ambiguous wall time. Never silently changes DST gaps. */
export function wallTimeCandidates(date,time,timeZone){
 if(!parseISODate(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Enter a valid date and time.');
 try{new Intl.DateTimeFormat('en-US',{timeZone}).format();}catch{throw Error('Choose a valid IANA time zone.');}
 const wall=Date.parse(date+'T'+time+':00Z'),offsets=new Set();
 for(let hours=-36;hours<=36;hours+=6){const sample=wall+hours*3600000,part=instantToWall(sample,timeZone);offsets.add(Date.parse(part.date+'T'+part.time+':00Z')-sample);}
 return [...offsets].map(offset=>new Date(wall-offset).toISOString()).filter(iso=>{const p=instantToWall(iso,timeZone);return p.date===date&&p.time===time;}).sort();
}

export function bindTabs(root,onChange=()=>{}) {
 const tabs=[...root.querySelectorAll('[role=tab]')];
 const select=tab=>{if(tab.disabled)return;tabs.forEach(t=>{t.setAttribute('aria-selected',String(t===tab));t.tabIndex=t===tab?0:-1;const panel=t.getAttribute('aria-controls');if(panel){const el=root.ownerDocument.getElementById(panel);if(el)el.hidden=t!==tab;}});onChange(tab.dataset.value,tab);};
 root.addEventListener('click',e=>{const tab=e.target.closest('[role=tab]');if(tabs.includes(tab))select(tab);});
 root.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const list=tabs.filter(t=>!t.disabled),at=list.indexOf(root.ownerDocument.activeElement);if(at<0)return;e.preventDefault();const target=e.key==='Home'?list[0]:e.key==='End'?list.at(-1):list[(at+(e.key==='ArrowRight'?1:-1)+list.length)%list.length];select(target);target.focus();});
 tabs.forEach(t=>t.tabIndex=t.getAttribute('aria-selected')==='true'?0:-1);return {select};
}

export function bindTooltips(manager,root) {
 let handle=null,timer;
 const clear=()=>{clearTimeout(timer);handle?.close('tooltip');handle=null;};
 const show=target=>{clear();timer=setTimeout(()=>{if(!target.isConnected||manager.stack.some(h=>!h.tooltip&&h.trigger===target))return;const content=manager.document.createElement('div');content.textContent=target.dataset.m35Tooltip;handle=manager.open({trigger:target,kind:'tooltip',content,width:Math.min(260,target.dataset.m35Tooltip.length*7+24),initialFocus:false});},350);};
 root.addEventListener('pointerover',e=>{const target=e.target.closest('[data-m35-tooltip]');if(target&&!target.contains(e.relatedTarget))show(target);});
 root.addEventListener('pointerout',e=>{const target=e.target.closest('[data-m35-tooltip]');if(target&&!target.contains(e.relatedTarget))clear();});
 root.addEventListener('focusin',e=>{if(e.target.dataset.m35Tooltip)show(e.target);});root.addEventListener('focusout',clear);
 return {destroy:clear};
}
// A rolling receive-stream sample, never a speed-test or whole-call quality score.
export function callQualitySample(reports,previous=null){
 const audio=(reports||[]).filter(r=>r.type==='inbound-rtp'&&(r.kind==='audio'||r.mediaType==='audio')&&!r.isRemote);
 const pair=(reports||[]).find(r=>r.type==='candidate-pair'&&r.state==='succeeded'&&(r.nominated||r.selected));
 const received=audio.reduce((n,r)=>n+(r.packetsReceived||0),0),lost=audio.reduce((n,r)=>n+(r.packetsLost||0),0);
 const stream=audio.map(r=>r.id).sort().join('|');
 const baseline=audio.length?{received,lost,stream}:null;
 const comparable=previous&&stream===previous.stream&&received>=previous.received&&lost>=previous.lost;
 const dr=comparable?received-previous.received:0,dl=comparable?lost-previous.lost:0;
 const loss=comparable&&dr+dl>0?100*dl/(dr+dl):null;
 const jitter=audio.length?Math.max(...audio.map(r=>Number.isFinite(r.jitter)?r.jitter*1000:NaN)):NaN;
 const rtt=Number.isFinite(pair?.currentRoundTripTime)?pair.currentRoundTripTime*1000:null;
 const j=Number.isFinite(jitter)?jitter:null;
 const complete=loss!==null&&j!==null&&rtt!==null;
 const quality=!complete?'Measuring':loss>=5||j>=50||rtt>=400?'Poor':loss>=2||j>=30||rtt>=200?'Unstable':'Good';
 return {loss,jitter:j,rtt,quality,baseline};
}
