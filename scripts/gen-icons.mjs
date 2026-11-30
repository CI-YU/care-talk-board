import fs from 'node:fs';
const names = 'toilet glass-water utensils soup snowflake thermometer-sun bed moon users pill footprints droplets volume-x eye-off phone hand clock heart smile frown mic mic-off volume-2 maximize-2 minimize-2 eraser undo-2 pencil message-square-text settings log-out trash-2 plus chevron-up chevron-down check x stethoscope shirt house wind ear accessibility person-standing heart-handshake coffee apple message-circle-question hand-heart send circle-help rotate-ccw copy share-2 download'.split(' ');
let out = '// Generated from lucide-static (ISC licence). Inlined so the app works offline.\n// Regenerate with the script in scripts/ if the icon set changes.\nexport const ICONS: Record<string, string> = {\n';
for (const n of names) {
  let s = fs.readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8');
  s = s.replace(/<!--.*?-->/s, '').replace(/\s+/g, ' ').trim();
  const inner = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').trim();
  out += `  '${n}': ${JSON.stringify(inner)},\n`;
}
out += '};\n\nexport type IconName = keyof typeof ICONS;\n\n/** Returns an inline SVG string. Stroke width is heavier than Lucide default so icons read like marker ink. */\nexport function icon(name: string, size = 24, stroke = 2.5): string {\n  const body = ICONS[name] ?? ICONS[\'circle-help\'];\n  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;\n}\n';
fs.writeFileSync('src/lib/icons.ts', out);
