import { websiteSoundEngine } from './websiteSoundEngine';

/**
 * 10 vibrant multi-color Website-style 3D glossy tab/button gradients
 * mixed across every Main Module's Sub-Menu tabs for cohesive Royal ERP styling.
 */
export const ROYAL_GLOSSY_TAB_PALETTES: readonly string[] = [
  'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/85',
  'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#bae6fd]/85',
  'from-[#fde047] via-[#f59e0b] to-[#b45309] text-[#3b1506] border-[#fef08a]',
  'from-[#fb7185] via-[#e11d48] to-[#9f1239] text-white border-[#fecdd3]/85',
  'from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border-[#e9d5ff]/85',
  'from-[#2dd4bf] via-[#0d9488] to-[#115e59] text-white border-[#99f6e4]/85',
  'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fed7aa]/85',
  'from-[#818cf8] via-[#4f46e5] to-[#312e81] text-white border-[#c7d2fe]/85',
  'from-[#f472b6] via-[#db2777] to-[#831843] text-white border-[#fbcfe8]/85',
  'from-[#ef4444] via-[#991b1b] to-[#5e1410] text-amber-50 border-[#f5c46b]/85',
];

/**
 * Returns Website-style glossy 3D pill/tab classes with different jewel-tone color mixes
 * and a clear royal golden active ring when selected.
 */
export function getRoyalGlossyTabClass(index: number, isActive: boolean): string {
  const palette = ROYAL_GLOSSY_TAB_PALETTES[index % ROYAL_GLOSSY_TAB_PALETTES.length];
  return `mmps-btn-3d-sm mmps-no-3d bg-gradient-to-b border ${palette} ${
    isActive
      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#fdf7e9] scale-[1.03] brightness-110 font-black'
      : 'opacity-88 hover:opacity-100 font-extrabold'
  }`;
}

export function playRoyalTabSound(): void {
  try {
    websiteSoundEngine.playClick('nav');
  } catch {
    // Ignore audio errors
  }
}
