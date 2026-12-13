import type { AppSettings, WallpaperPreset } from '../types/models';

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  // Dark Collection
  {
    id: 'dark-aurora',
    name: 'Midnight Aurora',
    category: 'dark',
    css: 'radial-gradient(at 15% 15%, #1e1b4b 0px, transparent 55%), radial-gradient(at 85% 20%, #0f4c5c 0px, transparent 50%), radial-gradient(at 50% 85%, #311042 0px, transparent 55%), #090d16'
  },
  {
    id: 'dark-obsidian',
    name: 'Obsidian Slate',
    category: 'dark',
    css: 'linear-gradient(135deg, #0b0f19 0%, #111827 50%, #0f172a 100%)'
  },
  {
    id: 'dark-cyber-dusk',
    name: 'Cyber Dusk',
    category: 'dark',
    css: 'radial-gradient(at 80% 10%, rgba(139, 92, 246, 0.28) 0px, transparent 50%), radial-gradient(at 20% 80%, rgba(14, 165, 233, 0.22) 0px, transparent 50%), #0a0c14'
  },
  {
    id: 'dark-emerald',
    name: 'Emerald Forest',
    category: 'dark',
    css: 'radial-gradient(at 20% 25%, rgba(16, 185, 129, 0.22) 0px, transparent 50%), radial-gradient(at 80% 75%, rgba(6, 78, 59, 0.35) 0px, transparent 55%), #07110e'
  },
  {
    id: 'dark-ember',
    name: 'Warm Ember',
    category: 'dark',
    css: 'radial-gradient(at 85% 20%, rgba(234, 88, 12, 0.24) 0px, transparent 50%), radial-gradient(at 15% 80%, rgba(159, 18, 57, 0.25) 0px, transparent 55%), #120b0d'
  },
  {
    id: 'dark-blueprint',
    name: 'Blueprint Grid',
    category: 'dark',
    css: 'linear-gradient(rgba(99, 102, 241, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(99, 102, 241, 0.08) 1px, transparent 1px), #0b1020',
    size: '24px 24px'
  },

  // Light Collection
  {
    id: 'light-cloud',
    name: 'Soft Cloud',
    category: 'light',
    css: 'radial-gradient(at 15% 15%, #e0e7ff 0px, transparent 55%), radial-gradient(at 85% 25%, #e0f2fe 0px, transparent 50%), radial-gradient(at 50% 90%, #fae8ff 0px, transparent 55%), #f8fafc'
  },
  {
    id: 'light-paper',
    name: 'Warm Paper',
    category: 'light',
    css: 'linear-gradient(135deg, #faf8f5 0%, #f3efe8 100%)'
  },
  {
    id: 'light-peach',
    name: 'Morning Peach',
    category: 'light',
    css: 'radial-gradient(at 10% 10%, #ffedd5 0px, transparent 55%), radial-gradient(at 90% 80%, #fce7f3 0px, transparent 55%), #fffbf7'
  },
  {
    id: 'light-mint',
    name: 'Mint Breeze',
    category: 'light',
    css: 'radial-gradient(at 20% 20%, #d1fae5 0px, transparent 50%), radial-gradient(at 85% 75%, #e0f2fe 0px, transparent 55%), #f6fefb'
  },
  {
    id: 'light-dots',
    name: 'Minimal Dots',
    category: 'light',
    css: 'radial-gradient(rgba(100, 116, 139, 0.22) 1px, transparent 1px), #f8fafc',
    size: '24px 24px'
  },
  {
    id: 'light-sky',
    name: 'Clear Sky',
    category: 'light',
    css: 'linear-gradient(180deg, #e0f2fe 0%, #f0f9ff 50%, #f8fafc 100%)'
  }
];

export const BOARD_COLORS = [
  '#6366f1', // Indigo
  '#0ea5e9', // Sky
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#ef4444', // Red
  '#14b8a6', // Teal
  '#64748b'  // Slate
];

export function resolveThemeMode(theme: AppSettings['theme']): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

export function applyThemeAndWallpaper(settings: AppSettings, isPopup = false): void {
  const resolved = resolveThemeMode(settings.theme);
  document.documentElement.setAttribute('data-theme', resolved);

  if (isPopup) return;

  const body = document.body;
  if (settings.customWallpaperDataUrl) {
    body.style.background = `linear-gradient(rgba(0,0,0,0.34), rgba(0,0,0,0.42)), url("${settings.customWallpaperDataUrl}") center / cover fixed no-repeat`;
    return;
  }

  const preset =
    WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId) ||
    WALLPAPER_PRESETS.find((w) => w.category === resolved) ||
    WALLPAPER_PRESETS[0];

  body.style.background = preset.css;
  body.style.backgroundSize = preset.size || 'cover';
  body.style.backgroundAttachment = 'fixed';
}
