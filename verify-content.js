#!/usr/bin/env node
/**
 * Verifies index.html content against 基本情報.json (canonical source).
 * Run: node verify-content.js
 */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(root, '基本情報.json'), 'utf8'));

const failures = [];
const passes = [];

function fail(field, expected, actual) {
  failures.push({ field, expected, actual });
}

function pass(field) {
  passes.push(field);
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
}

// --- meta description (README lists family-oriented copy as a known gap) ---
const metaMatch = html.match(/<meta name="description" content="([^"]*)">/);
const metaDesc = metaMatch ? metaMatch[1] : null;
const familyKeywords = ['家族', 'ファミリー', 'お子さま', 'キッズ'];
const hasFamilyMeta = familyKeywords.some((k) => metaDesc?.includes(k));
if (!hasFamilyMeta) {
  fail(
    'meta description (family-oriented)',
    `Should mention family audience. Suggested: "${data.cafe.catchphrase}" or subcatchphrase`,
    metaDesc
  );
} else {
  pass('meta description (family-oriented)');
}

// --- catchphrase & subcatchphrase (hero uses <em> inside the phrase) ---
const htmlText = stripTags(html);
if (!htmlText.includes(data.cafe.catchphrase.replace(/。$/, ''))) {
  fail('catchphrase in hero', data.cafe.catchphrase, 'not found in index.html');
} else {
  pass('catchphrase in hero');
}

if (!html.includes(data.cafe.subcatchphrase)) {
  fail('subcatchphrase', data.cafe.subcatchphrase, 'not found');
} else {
  pass('subcatchphrase');
}

// --- menu items ---
for (const item of data.menu) {
  if (!html.includes(item.name)) {
    fail(`menu name: ${item.name}`, item.name, 'missing');
    continue;
  }
  const priceStr = `¥${item.price.toLocaleString('ja-JP')}`;
  const pricePlain = `¥${item.price}`;
  if (!html.includes(priceStr) && !html.includes(pricePlain)) {
    fail(`menu price: ${item.name}`, pricePlain, 'price not found');
  } else {
    pass(`menu: ${item.name}`);
  }
}

// --- hours ---
const hourChecks = [
  [data.hours.weekday.label, `${data.hours.weekday.open} – ${data.hours.weekday.close}`],
  ['土曜日', `${data.hours.saturday.open} – ${data.hours.saturday.close}`],
  [data.hours.sunday_holiday.label, `${data.hours.sunday_holiday.open} – ${data.hours.sunday_holiday.close}`],
  ['定休日', data.hours.closed],
];
for (const [label, time] of hourChecks) {
  if (!html.includes(label) || !html.includes(time)) {
    fail(`hours: ${label}`, time, 'not found in index.html');
  } else {
    pass(`hours: ${label}`);
  }
}

// --- location & contact ---
if (!html.includes(data.location.address)) {
  fail('address', data.location.address, 'missing');
} else {
  pass('address');
}

if (!html.includes(data.contact.phone)) {
  fail('phone', data.contact.phone, 'missing');
} else {
  pass('phone');
}

// --- highlights stats ---
for (const [key, val] of Object.entries(data.cafe.highlights)) {
  if (!html.includes(String(val))) {
    fail(`highlight: ${key}`, val, 'stat not found');
  } else {
    pass(`highlight: ${key}`);
  }
}

// --- cross-format: json vs yaml key fields ---
const yaml = fs.readFileSync(path.join(root, '基本情報.yaml'), 'utf8');
const yamlChecks = [
  ['cafe name', data.cafe.name, yaml.includes(`name: ${data.cafe.name}`) || yaml.includes(`name: "${data.cafe.name}"`)],
  ['phone in yaml', data.contact.phone, yaml.includes(data.contact.phone)],
];
for (const [label, expected, ok] of yamlChecks) {
  if (!ok) fail(`yaml sync: ${label}`, expected, 'missing in 基本情報.yaml');
  else pass(`yaml sync: ${label}`);
}

// --- report ---
console.log('Content verification: index.html vs 基本情報.json\n');
console.log(`PASS: ${passes.length}`);
console.log(`FAIL: ${failures.length}\n`);

if (failures.length) {
  console.log('Failures:');
  for (const f of failures) {
    console.log(`  ✗ ${f.field}`);
    console.log(`    expected: ${f.expected}`);
    console.log(`    actual:   ${f.actual ?? '(missing)'}`);
  }
  process.exit(1);
}

console.log('All checks passed.');
process.exit(0);
