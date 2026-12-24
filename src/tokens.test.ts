import { describe, expect, it } from 'vitest';

/** Stylesheets take colours, spacing, type sizes and shadows from the theme tokens (settings.ts), never as literals. */
// CSS reaches ?raw only with test.css.include (vite.config.ts)
const styles = import.meta.glob(['./**/*.svelte', './**/*.css'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Drawn on purpose with fixed values: map pins, the bank QR code, print, the video tiles, the brand mail preview. */
const ALLOWED = [
  './ui/LocationMap.svelte',
  './features/finance/BankQr.svelte',
  './features/meetings/CallWindow.svelte',
  './features/settings/BrandMailView.svelte',
];

const RULES: [string, RegExp][] = [
  ['colour', /:[^;{}]*(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i],
  ['font size', /font-size:\s*[\d.]+(px|rem|em)/],
  // 1–2px stay allowed as optical nudges; everything larger is a spacing step
  ['spacing', /(?:^|[\s;{])(?:padding|margin|gap)[a-z-]*:[^;{}]*?(?<![\w.-])(?:[3-9]|\d{2,})(?:\.\d+)?(?:px|rem)/],
];

describe('theme tokens', () => {
  it('replace literal colours, font sizes and spacing in stylesheets', () => {
    const found: string[] = [];
    for (const [file, source] of Object.entries(styles)) {
      if (ALLOWED.includes(file)) continue;
      const css = file.endsWith('.css') ? source : (source.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '');
      css.split('\n').forEach((line, i) => {
        if (line.includes('calc(') || line.includes('@media')) return;
        for (const [rule, pattern] of RULES) if (pattern.test(line)) found.push(`${file}:${i + 1} ${rule}: ${line.trim()}`);
      });
    }
    expect(found).toEqual([]);
  });
});
