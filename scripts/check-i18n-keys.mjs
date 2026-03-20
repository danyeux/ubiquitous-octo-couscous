#!/usr/bin/env node

/**
 * Compares locale JSON keys across all apps to ensure consistency.
 * Usage: node scripts/check-i18n-keys.mjs
 */

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const localeDirs = [
  'apps/web/src/i18n',
  'apps/mobile/locales',
];

const locales = ['cs', 'en'];

let hasErrors = false;

for (const dir of localeDirs) {
  const fullDir = join(root, dir);
  if (!existsSync(fullDir)) {
    console.warn(`Warning: ${dir} does not exist`);
    continue;
  }

  const keys = {};
  for (const locale of locales) {
    const filePath = join(fullDir, `${locale}.json`);
    if (!existsSync(filePath)) {
      console.error(`Error: Missing locale file ${dir}/${locale}.json`);
      hasErrors = true;
      continue;
    }
    const content = JSON.parse(readFileSync(filePath, 'utf-8'));
    keys[locale] = new Set(flattenKeys(content));
  }

  // Compare keys between locales
  const allLocales = Object.keys(keys);
  for (let i = 0; i < allLocales.length; i++) {
    for (let j = i + 1; j < allLocales.length; j++) {
      const a = allLocales[i];
      const b = allLocales[j];

      for (const key of keys[a]) {
        if (!keys[b].has(key)) {
          console.error(`Error: Key "${key}" exists in ${dir}/${a}.json but not in ${dir}/${b}.json`);
          hasErrors = true;
        }
      }
      for (const key of keys[b]) {
        if (!keys[a].has(key)) {
          console.error(`Error: Key "${key}" exists in ${dir}/${b}.json but not in ${dir}/${a}.json`);
          hasErrors = true;
        }
      }
    }
  }
}

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      keys.push(...flattenKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

if (hasErrors) {
  console.error('\ni18n check failed! Fix the errors above.');
  process.exit(1);
} else {
  console.log('i18n check passed! All locale files have matching keys.');
}
