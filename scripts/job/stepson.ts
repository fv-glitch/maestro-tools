// Turn plain (top-level, non-macro) steps on, e.g. the saw cuts a machining program carries switched off, so the
// cut runs in the same program. Optionally take each step's Operation block (stored toolpath) from a donor program
// of the same master where that step is on and up to date (same step / feature / operation IDs and identical
// feature block, checked), e.g. the matching 'DOOR CUT' / 'JAMBCUT' program.
//   npx tsx scripts/job/stepson.ts src.pgmx out.pgmx "Name" "Step" ["Step" ...] [--ops donor.pgmx]
import { readPgmx, getXml, writePgmx } from '../../src/engine/archive';
import { assertSafe } from '../../src/engine/validate';
import { splice } from './lib';

const STEP = /<Executable i:type="a:MachiningWorkingStep"[^>]*><Key[^>]*><ID>(\d+)<\/ID><ObjectType>[^<]*<\/ObjectType><\/Key><Name[^>]*>([^<]*)<\/Name><Description\/><IsEnabled>(\w+)<\/IsEnabled>/g;

function plainStep(t: string, nm: string) {
  const vsp = [...t.matchAll(/<Executable i:type="VisualSubProgram"><Key[^>]*><ID>\d+<\/ID>/g)].map((m) => [m.index!, t.indexOf('</FileName></Executable>', m.index!)] as const);
  const ms = [...t.matchAll(STEP)].filter((m) => m[2] === nm && !vsp.some(([a, b]) => a < m.index! && m.index! < b));
  if (ms.length !== 1) throw new Error(`plain step ${nm}: ${ms.length} found`);
  const m = ms[0];
  const end = t.indexOf('</Executable>', m.index!);
  const ids = [...t.slice(m.index!, end).matchAll(/<b:ID>(\d+)<\/b:ID>/g)].map((x) => x[1]);
  return { m, feature: ids[0], operation: ids[1] };
}

// whole element <tag ...>...</tag> whose own Key holds id
function element(t: string, tag: string, id: string): [number, number] {
  const k = t.indexOf(`<ID>${id}</ID>`); if (k < 0) throw new Error(`id ${id} not found`);
  if (t.indexOf(`<ID>${id}</ID>`, k + 1) >= 0) throw new Error(`id ${id} is a key twice`);
  const st = t.lastIndexOf(`<${tag} `, k); if (st < 0) throw new Error(`${tag} ${id}: no start`);
  const re = new RegExp(`<(/?)${tag}[\\s>]`, 'g'); re.lastIndex = st; let depth = 0; let m;
  while ((m = re.exec(t))) {
    if (m[1] === '') depth++; else if (--depth === 0) return [st, t.indexOf('>', m.index) + 1];
  }
  throw new Error(`${tag} ${id}: no end`);
}

export function stepsOn(t: string, names: string[], donor?: string) {
  const edits: [number, number, string][] = [];
  for (const nm of names) {
    const { m, feature, operation } = plainStep(t, nm);
    const ex = [...t.matchAll(/<a:Expression>.*?<\/a:Expression>/gs)].filter((e) => e[0].includes(`<b:ID>${m[1]}</b:ID>`) && e[0].includes('<a:Name>IsEnabled</a:Name>'));
    if (ex.length) throw new Error(`${nm}: IsEnabled is driven by an expression; change the variable instead`);
    if (m[3] !== 'true') { const p = m.index! + m[0].length - '</IsEnabled>'.length - m[3].length; edits.push([p, p + m[3].length, 'true']); }
    if (donor) {
      const d = plainStep(donor, nm);
      if (d.m[1] !== m[1] || d.feature !== feature || d.operation !== operation) throw new Error(`${nm}: donor IDs differ`);
      if (d.m[3] !== 'true') throw new Error(`${nm}: off in the donor`);
      const [fa, fb] = element(t, 'ManufacturingFeature', feature); const [ga, gb] = element(donor, 'ManufacturingFeature', feature);
      if (t.slice(fa, fb) !== donor.slice(ga, gb)) throw new Error(`${nm}: feature block differs from the donor`);
      const [oa, ob] = element(t, 'Operation', operation); const [da, db] = element(donor, 'Operation', operation);
      if (t.slice(oa, ob) !== donor.slice(da, db)) edits.push([oa, ob, donor.slice(da, db)]);
      console.log(`  ${nm}: operation ${t.slice(oa, ob) === donor.slice(da, db) ? 'already identical' : 'taken from donor'}`);
    }
  }
  return splice(t, edits);
}

if (process.argv[1]?.endsWith('stepson.ts')) {
  const args = process.argv.slice(2); const i = args.indexOf('--ops');
  const donorPath = i >= 0 ? args.splice(i, 2)[1] : undefined;
  const [src, out, name, ...names] = args;
  const a = readPgmx(src); const t = getXml(a);
  const nt = stepsOn(t, names, donorPath ? getXml(readPgmx(donorPath)) : undefined);
  assertSafe(t, nt); writePgmx(a, nt, out, name); console.log(name, 'on:', names.join(', '));
}
