import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/index.css', 'utf8');

function luminance(hex: string) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const component = parseInt(hex.slice(index * 2, index * 2 + 2), 16) / 255;
    const linear = component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
    return sum + weight * linear;
  }, 0);
}

it.each(['light', 'dark'])('maintains 4.5:1 text contrast on common surfaces in %s mode', theme => {
  const block = css.split('--canvas:').filter(part => part.split('}')[0].includes('--info-soft:'))[theme === 'light' ? 0 : 1];
  const colors = new Map(Array.from(('--canvas:' + block.split('}')[0]).matchAll(/--([a-z-]+):\s*#([a-f0-9]{6});/gi),
    ([, name, hex]) => [name, luminance(hex)] as const));
  for (const text of ['fg', 'fg-muted', 'fg-subtle', 'primary', 'accent', 'info', 'danger', 'warning', 'success']) {
    const backgrounds = ['canvas', 'surface', 'surface-muted'];
    if (text.startsWith('fg')) backgrounds.push('primary-soft');
    else backgrounds.push(text + '-soft');
    for (const background of backgrounds) {
      const a = colors.get(text)!;
      const b = colors.get(background)!;
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), text + ' / ' + background).toBeGreaterThanOrEqual(4.5);
    }
  }
  const primaryFg = colors.get('primary-fg')!;
  const brand = colors.get('brand') ?? colors.get('primary')!;
  const primaryHover = colors.get('primary-hover')!;
  expect((Math.max(primaryFg, brand) + 0.05) / (Math.min(primaryFg, brand) + 0.05), 'primary-fg / brand').toBeGreaterThanOrEqual(4.5);
  expect((Math.max(primaryFg, primaryHover) + 0.05) / (Math.min(primaryFg, primaryHover) + 0.05), 'primary-fg / primary-hover').toBeGreaterThanOrEqual(4.5);
});
