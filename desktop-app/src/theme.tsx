import { useEffect, useState, type ReactElement } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'icn.theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function loadTheme(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

/** ใส่ data-theme ที่ <html> — เรียกก่อน render เพื่อไม่ให้หน้าจอกะพริบสีขาว */
export function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && media().matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function useTheme(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(loadTheme);
  useEffect(() => {
    applyTheme(pref);
    localStorage.setItem(KEY, pref);
    if (pref !== 'system') return;
    const m = media();
    const on = () => applyTheme('system');
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [pref]);
  return [pref, setPref];
}

const Sun = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
const Moon = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
const Auto = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>;

const OPTIONS: { v: ThemePref; label: string; icon: () => ReactElement }[] = [
  { v: 'system', label: 'ตามระบบ', icon: Auto },
  { v: 'light', label: 'สว่าง', icon: Sun },
  { v: 'dark', label: 'มืด', icon: Moon },
];

export function ThemeSwitch({ pref, onChange }: { pref: ThemePref; onChange: (p: ThemePref) => void }) {
  return (
    <div className="theme-switch" role="group" aria-label="ธีม">
      {OPTIONS.map(({ v, label, icon: I }) => (
        <button key={v} aria-pressed={pref === v} aria-label={`ธีม${label}`} title={`ธีม${label}`} onClick={() => onChange(v)}><I /></button>
      ))}
    </div>
  );
}
