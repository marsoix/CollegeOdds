import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'src', 'data', 'colleges.json');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const OUT_FILE = path.join(OUT_DIR, 'colleges-compact.json');

const colleges = JSON.parse(readFileSync(SOURCE, 'utf8'));

const compact = colleges.map((college) => ({
  slug: college.slug,
  name: college.name,
  city: college.city ?? null,
  state: college.state,
  stateName: college.stateName,
  type: college.type,
  acceptanceRate: college.acceptanceRate ?? null,
  sat25: college.sat25 ?? null,
  sat75: college.sat75 ?? null,
  act25: college.act25 ?? null,
  act75: college.act75 ?? null,
  gpaLow: college.gpaLow ?? null,
  gpaMid: college.gpaMid ?? null,
  gpaHigh: college.gpaHigh ?? null,
  testPolicy: college.testPolicy ?? null,
  undergrads: college.undergrads ?? null,
  costOfAttendance: college.costOfAttendance ?? null,
}));

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_FILE, JSON.stringify(compact), 'utf8');

const kb = (readFileSync(OUT_FILE).length / 1024).toFixed(0);
console.log(`✓ public/data/colleges-compact.json · ${compact.length} colleges · ${kb} KB raw`);
