import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/anuphan/thai-400.css';
import '@fontsource/anuphan/thai-500.css';
import '@fontsource/anuphan/thai-600.css';
import '@fontsource/anuphan/thai-700.css';
import '@fontsource/anuphan/latin-400.css';
import '@fontsource/anuphan/latin-500.css';
import '@fontsource/anuphan/latin-600.css';
import '@fontsource/anuphan/latin-700.css';
import './styles.css';
import App from './App';
import { applyTheme, loadTheme } from './theme';

applyTheme(loadTheme());

// เครื่องสเปคต่ำ (CPU ≤ 4 core หรือ RAM ≤ 4 GB): ปิด animation ที่วิ่งตลอดเวลา เหลือแค่ transition สั้นๆ
const nav = navigator as Navigator & { deviceMemory?: number };
if ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) document.documentElement.dataset.motion = 'lite';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
