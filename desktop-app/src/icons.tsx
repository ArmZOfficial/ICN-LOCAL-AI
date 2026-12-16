import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 16, sw = 1.9): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: sw, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
});
const mk = (d: string, sw?: number) => ({ size, ...p }: P) => <svg {...base(size, sw)} {...p}><path d={d} /></svg>;

export const Plus = mk('M12 5v14M5 12h14', 2);
export const Search = ({ size, ...p }: P) => <svg {...base(size, 2)} {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
export const Book = mk('M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h6', 1.8);
export const Sparkle = mk('M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z', 2);
export const Clip = mk('M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14.5 7', 1.9);
export const ArrowUp = mk('M12 19V5M6 11l6-6 6 6', 2.3);
export const Chevron = mk('M6 9l6 6 6-6', 2.2);
export const ChevronUp = mk('M6 15l6-6 6 6', 2.2);
export const Check = mk('M5 12l5 5 9-10', 2.4);
export const Lock = ({ size, ...p }: P) => <svg {...base(size, 2)} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
export const Eye = ({ size, ...p }: P) => <svg {...base(size, 1.8)} {...p}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
export const Copy = ({ size, ...p }: P) => <svg {...base(size, 1.8)} {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
export const ThumbUp = mk('M7 10v10H4V10zM7 10l4-7c1.7 0 2.6 1.2 2.2 2.8L12.5 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7', 1.8);
export const ThumbDown = mk('M17 14V4h3v10zM17 14l-4 7c-1.7 0-2.6-1.2-2.2-2.8l.7-3.2H5a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 6.2 4H17', 1.8);
export const Retry = mk('M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7', 1.8);
export const Stop = ({ size = 12 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="5" y="5" width="14" height="14" rx="2" /></svg>;
export const Dots = ({ size = 16 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>;
export const Image = ({ size, ...p }: P) => <svg {...base(size, 2)} {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 8" /></svg>;
export const Doc = mk('M7 3h7l5 5v13H7zM14 3v5h5', 2);
export const Logout = mk('M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', 1.8);
export const Gear = ({ size, ...p }: P) => <svg {...base(size, 1.8)} {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>;
export const X = mk('M6 6l12 12M18 6L6 18', 2);
export const Menu = mk('M4 7h16M4 12h16M4 17h10', 2);
export const Globe = ({ size, ...p }: P) => <svg {...base(size, 1.7)} {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" /></svg>;
