#!/usr/bin/env node
// WCAG 2.1 contrast check of the colour tokens of web/src/index.css, for the
// three themes (light = @theme, .sepia, .dark). No dependency: the tokens are
// read with regular expressions. Exits with code 1 if a pair is below its
// threshold (and is not listed in EXCEPTIONS). See docs/DESIGN.md.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CSS_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../src/index.css');

/** [foreground, background, threshold] — evaluated in each theme. */
const PAIRS = [
    ...['paper-white', 'paper-muted'].flatMap((fg) =>
        ['carbon', 'carbon-light', 'carbon-dark', 'select'].map((bg) => [fg, bg, 4.5]),
    ),
    ['on-nature', 'nature', 4.5],
    ['nature', 'carbon-light', 4.5], // links and actions
    ['earth', 'carbon-light', 3], // icon use (favourite star)
];

/**
 * Accepted failures, as "theme:fg/bg". Each one must be justified in
 * docs/DESIGN.md (section "Exceptions de contraste").
 */
const EXCEPTIONS = new Set([]);

const THEMES = [
    ['clair', /@theme\s*\{([\s\S]*?)\n\}/],
    ['sépia', /^\.sepia\s*\{([\s\S]*?)\n\}/m],
    ['sombre', /^\.dark\s*\{([\s\S]*?)\n\}/m],
];

function readTokens(block) {
    const tokens = {};
    for (const m of block.matchAll(/--color-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
        tokens[m[1]] = m[2];
    }
    return tokens;
}

function parseHex(hex) {
    let h = hex.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) throw new Error(`Unsupported colour ${hex}`);
    if (h.length === 8 && h.slice(6) !== 'ff') throw new Error(`Translucent colour ${hex} cannot be checked`);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

function luminance(hex) {
    const [r, g, b] = parseHex(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(CSS_PATH, 'utf8');
let light = null;
const rows = [];
let failures = 0;

for (const [theme, re] of THEMES) {
    const block = css.match(re);
    if (!block) {
        console.error(`Bloc du thème ${theme} introuvable dans ${CSS_PATH}`);
        process.exit(1);
    }
    // A token missing from a theme inherits the light value.
    const tokens = { ...(light ?? {}), ...readTokens(block[1]) };
    light ??= tokens;

    for (const [fg, bg, min] of PAIRS) {
        if (!tokens[fg] || !tokens[bg]) {
            console.error(`Token manquant : --color-${tokens[fg] ? bg : fg}`);
            process.exit(1);
        }
        const ratio = contrast(tokens[fg], tokens[bg]);
        const key = `${theme}:${fg}/${bg}`;
        let status = 'OK';
        if (ratio < min) {
            if (EXCEPTIONS.has(key)) status = 'EXCEPTION';
            else {
                status = 'ÉCHEC';
                failures++;
            }
        }
        rows.push([theme, `${fg} (${tokens[fg]}) sur ${bg} (${tokens[bg]})`, ratio.toFixed(2), `${min}:1`, status]);
    }
}

const head = ['Thème', 'Paire', 'Rapport', 'Seuil', 'Résultat'];
const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
const line = (cells) => cells.map((c, i) => (i === 2 ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join('  ');
console.log(line(head));
console.log(widths.map((w) => '-'.repeat(w)).join('  '));
rows.forEach((r) => console.log(line(r)));
console.log(`\n${rows.length} paires vérifiées, ${failures} en échec.`);
process.exit(failures > 0 ? 1 : 0);
