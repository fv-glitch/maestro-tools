/**
 * Parametric weatherboard letterbox: a model of a 1920s gable-fronted villa / bungalow (30 Cambridge St,
 * styled on Shane's reference letterbox photos): weatherboard walls, board-and-batten gable with a brass
 * MAIL plate over the slot, recessed porch behind three pointed (gothic) arches under a corrugated hood,
 * two windows with awnings on brackets, a boarded rear door on brass hinges, corrugated iron roof.
 *
 * Pure geometry: one set of named parameters -> parts, cut list, per-part machining features
 * (outline, through cuts, pockets, cutter passes, grooves, holes), DXF per part and a depth map
 * for renders. Nothing here writes a .pgmx: programs are built from Shane's proven steps on the
 * Maestro PC (CLAUDE.md rule 5). Everything is UNTESTED until a test piece is cut.
 *
 * Part frame: x across the part, y up the part, outside face up (z = 0), cuts go to negative z.
 * All panels are machined on ONE face only (outside); joints are glue + stainless screws into
 * internal cleats, so no flip programs are needed. World frame (viewer): x across the front,
 * y up from the floor underside, z from the front face (0) to the back face (D).
 *
 * Tools (def.tlgx in the project programs, SinkingLength = usable cut length):
 *   E019 16mm (95)  outlines, mail slot          E016 8mm (38)  pockets, openings, weatherboard passes
 *   E017 3mm (15)   door panel grooves, thin-sheet profiles (sharp arch points)            E010 6mm ball (30)  corrugated roof + porch hood
 *   E025 10mm drill (50)  drains                   E022 3mm drill (40) door knob pilot
 * Feed ranges are NOT in def.tlgx (Maestro's tool database holds them); programs must take feeds
 * from proven steps for the same tool.
 */

export type Pt = [number, number];

export interface LetterboxParams {
  T: number;            // main sheet thickness (walls, floor, roof unless roofT)
  thinT: number;        // thin sheet for the arch frame and brackets
  W: number;            // body width (front panel width)
  D: number;            // body depth, front face to back face
  Hw: number;           // wall height, floor underside to eave line
  pitch: number;        // roof pitch, degrees
  eaveOH: number;       // roof overhang past the side walls, horizontal
  gableOH: number;      // roof overhang past the front and back faces
  base: number;         // plain skirt band at the bottom of the walls
  facing: number;       // applied corner facing width
  facingT: number;      // corner facing thickness
  exposure: number;     // weatherboard exposure (board height on the wall)
  lap: number;          // weatherboard lap depth (deepest cut, under the board above)
  boardStyle: 'bevel' | 'step';
  stepover: number;     // bevel pass spacing (E016)
  slotW: number; slotH: number; slotUp: number;    // mail slot in the gable; slotUp = eave line to slot bottom
  plateW: number; plateH: number;                  // brass mail plate (bought) centred on the slot
  winW: number; winH: number; winSill: number; winX: number;  // window pane area, sill height, centre offset from middle
  winFrame: number; meetingRail: number; paneDepth: number; glazing: 'recess' | 'through';
  awnD: number; awnPitch: number;                  // window awning projection and slope
  porchW: number; porchH: number; porchDepth: number; floorProj: number;  // porch opening, recess depth, floor projection
  archPost: number; archOv: number; archBeam: number; archNarrow: number;  // gothic arch frame
  hoodD: number; hoodPitch: number;                // porch hood projection and slope
  doorW: number; doorH: number;                    // door on the porch back wall
  bdW: number; bdH: number; bdY: number; bdGap: number;  // rear door opening, height of its bottom, clearance per side
  gableBand: number; barge: number; battenPitch: number; battenW: number; bayDepth: number;
  roofRib: number; ribDepth: number;
  roofStyle: 'corrugated' | 'ribs';  // corrugated = ball nose raster of a sine; ribs = E017 grooves
  roofT: number;        // roof panel thickness
  corrTool: 'E010' | 'E026';         // ball nose: E010 6mm (default) or E026 3mm
  corrPitch: number;    // corrugation wavelength (crest to crest)
  corrDepth: number;    // crest to trough
  corrStep: number;     // ball nose stepover across the ribs
  chimney: boolean; chimneyW: number; chimneyUp: number; chimneyX: number;
  slotHeightTarget: number;  // NZ Post: slot 900..1200 above ground
  margin: number;            // blank margin round each CNC part
  onion: number;             // skin left on through cuts and small parts
}

export const DEFAULTS: LetterboxParams = {
  T: 18, thinT: 9, W: 450, D: 360, Hw: 320, pitch: 40, eaveOH: 35, gableOH: 30,
  base: 20, facing: 20, facingT: 6, exposure: 18, lap: 2.5, boardStyle: 'bevel', stepover: 2,
  slotW: 240, slotH: 40, slotUp: 20, plateW: 256, plateH: 56,
  winW: 48, winH: 100, winSill: 95, winX: 150, winFrame: 8, meetingRail: 6, paneDepth: 3, glazing: 'recess',
  awnD: 28, awnPitch: 20,
  porchW: 190, porchH: 170, porchDepth: 80, floorProj: 25,
  archPost: 10, archOv: 8, archBeam: 6, archNarrow: 0.45,
  hoodD: 45, hoodPitch: 15,
  doorW: 56, doorH: 120,
  bdW: 350, bdH: 240, bdY: 40, bdGap: 2,
  gableBand: 12, barge: 10, battenPitch: 40, battenW: 8, bayDepth: 1.5,
  roofRib: 16, ribDepth: 1,
  roofStyle: 'corrugated', roofT: 18, corrTool: 'E010', corrPitch: 12, corrDepth: 2.5, corrStep: 1,
  chimney: false, chimneyW: 40, chimneyUp: 45, chimneyX: 110,
  slotHeightTarget: 1075, margin: 15, onion: 0.5,
};

export const TOOLS: Record<string, { d: number; cut: number; what: string; ball?: boolean }> = {
  E010: { d: 6, cut: 30, what: '6mm ball', ball: true }, E026: { d: 3, cut: 21, what: '3mm ball', ball: true },
  E019: { d: 16, cut: 95, what: '16mm' }, E016: { d: 8, cut: 38, what: '8mm' }, E017: { d: 3, cut: 15, what: '3mm' },
  E025: { d: 10, cut: 50, what: '10mm drill' }, E022: { d: 3, cut: 40, what: '3mm drill' },
};

export type Feature =
  | { kind: 'profile'; tool: string; depth: number; poly: Pt[]; note: string }             // outside cut along the outline
  | { kind: 'through'; tool: string; depth: number; poly: Pt[]; note: string }             // inside cut-out (may leave an onion skin)
  | { kind: 'pocket'; tool: string; depth: number; poly: Pt[]; note: string }
  | { kind: 'pass'; tool: string; depth: number; a: Pt; b: Pt; note: string }               // cutter centre line
  | { kind: 'groove'; tool: string; depth: number; a: Pt; b: Pt; note: string }
  | { kind: 'hole'; tool: string; depth: number; c: Pt; r: number; note: string };

export interface Part {
  id: string; name: string; qty: number; thick: number;
  outline: Pt[];               // part outline, outside face view
  features: Feature[];         // in machining order
  cnc: boolean; blank?: 'own' | 'smalls' | 'thin'; notes: string[];
  size: [number, number];      // bounding box
}

const rad = (d: number) => (d * Math.PI) / 180;
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[r2(x0), r2(y0)], [r2(x1), r2(y0)], [r2(x1), r2(y1)], [r2(x0), r2(y1)]];
const r2 = (n: number) => Math.round(n * 100) / 100;

export interface Derived {
  rise: number; apexY: number; slotY0: number; slotY1: number; boards: number;
  roofSlope: number; roofWidth: number; sideLen: number; inner: [number, number, number];
  porch: { x0: number; x1: number; y0: number; y1: number; FW: number; frameH: number; backW: number };
  bd: { x0: number; y0: number; x1: number; y1: number };
  postTop: number; warnings: string[];
}

/** Half-width of the gable at height y (from the floor underside), inside the barge margin. */
const gableHalf = (p: LetterboxParams, y: number) => p.W / 2 - (y - p.Hw) / Math.tan(rad(p.pitch)) - p.barge / Math.sin(rad(p.pitch));

export function derive(p: LetterboxParams): Derived {
  const rise = (p.W / 2) * Math.tan(rad(p.pitch));
  const slotY0 = p.Hw + p.slotUp, slotY1 = slotY0 + p.slotH;
  const boards = Math.floor((p.Hw - p.base) / p.exposure);
  const roofSlope = (p.W / 2 + p.eaveOH) / Math.cos(rad(p.pitch));
  const inner: [number, number, number] = [p.W - 2 * p.T, p.D - 2 * p.T, p.Hw - p.T];
  const cx = p.W / 2;
  const porch = { x0: cx - p.porchW / 2, x1: cx + p.porchW / 2, y0: 2 * p.T, y1: 2 * p.T + p.porchH, FW: p.porchW + 2 * p.archOv, frameH: p.porchH + p.archOv, backW: p.porchW + 2 * p.T };
  const bd = { x0: cx - p.bdW / 2, x1: cx + p.bdW / 2, y0: p.bdY, y1: p.bdY + p.bdH };
  const warnings: string[] = [];
  const winOuter = p.winW / 2 + p.winFrame, awnHalf = winOuter + 6;
  if (p.winX - awnHalf < porch.FW / 2 + 4) warnings.push('window awnings run into the porch arch frame: reduce winX or the porch');
  if (p.winX + awnHalf > p.W / 2 - p.facing + p.facingT - 4) warnings.push('windows run into the corner facings');
  if (p.winSill + p.winH + p.winFrame + 30 > p.Hw) warnings.push('window awning runs past the eave line');
  if (porch.y1 + p.archOv + p.hoodD * Math.tan(rad(p.hoodPitch)) + 20 > p.Hw) warnings.push('porch hood runs past the eave line');
  if (gableHalf(p, slotY0 + p.slotH / 2 + p.plateH / 2) < p.plateW / 2) warnings.push(`mail plate ${p.plateW} x ${p.plateH} does not fit the gable at ${p.pitch} deg: smaller plate, lower slot or steeper roof`);
  if (p.slotW < 230) warnings.push('NZ Post: slot must take A4 magazines and C4 envelopes unfolded (keep >= 230 wide)');
  if (p.plateW < p.slotW + 12 || p.plateH < p.slotH + 12) warnings.push('mail plate smaller than the slot');
  if (inner[0] < 297 && inner[1] < 297) warnings.push('A4 cannot lie flat inside (needs 297 one way)');
  if (p.bdW > p.W - 2 * p.T - 2 * 18 - 10) warnings.push('rear door opening runs into the corner cleats');
  if (p.bdY < 2 * p.T + 4) warnings.push('rear door bottom below the floor top: mail falls out');
  if (p.bdY + p.bdH > p.Hw - 10) warnings.push('rear door runs into the eave band');
  if (p.porchDepth + 2 * p.T > inner[1] / 2) warnings.push('porch recess takes more than half the inside depth');
  if (p.lap + 0.5 > p.T / 3) warnings.push('lap too deep for the sheet');
  if (p.roofStyle === 'corrugated') {
    const r = TOOLS[p.corrTool].d / 2, Rt = (p.corrPitch ** 2) / (2 * Math.PI ** 2 * p.corrDepth);
    const c = corrugation(p);
    if (p.corrDepth - c.trough > 0.05) warnings.push(`${p.corrTool} ball (R${r}) is bigger than the trough curve (R${Rt.toFixed(1)}): troughs come out ${(p.corrDepth - c.trough).toFixed(2)} shallow`);
    if (p.corrDepth > 3) warnings.push('corrugation deeper than 3: heavy for a small ball nose (E026 broke at 16 deep)');
    if (p.corrDepth + 6 > p.roofT) warnings.push('roof too thin for the corrugation');
    if (p.corrStep > r / 2) warnings.push('corrugation stepover over half the ball radius: visible scallops');
  }
  for (const [d, t] of [[p.T + 0.2, 'E019']] as const) if (d > TOOLS[t].cut) warnings.push(`${t} cut length ${TOOLS[t].cut} < ${d}`);
  // slot height off the ground: box sits on a post-top plate of thickness T
  const postTop = p.slotHeightTarget - (slotY0 + slotY1) / 2 - p.T;
  return { rise, apexY: p.Hw + rise, slotY0, slotY1, boards, roofSlope, roofWidth: p.D + 2 * p.gableOH, sideLen: p.D - 2 * p.T, inner, porch, bd, postTop, warnings };
}

/** Bevel weatherboard passes for one board band [yb, yt] between x0..x1 (region edges, not cutter centres). */
function boardPasses(p: LetterboxParams, yb: number, yt: number, x0: number, x1: number, out: Feature[], note: string) {
  const R = TOOLS.E016.d / 2;
  const xa = x0 + R, xb = x1 - R; if (xb - xa < 1) return;
  const passes: [number, number][] = [[yt - R, p.lap]];   // full lap depth under the butt of the board above
  if (p.boardStyle === 'bevel') {
    for (let a = yt - 2 * R - p.stepover; a >= yb - 1e-6; a -= p.stepover) {
      const d = p.lap * ((a + p.stepover / 2 - yb) / (yt - 2 * R - yb));
      if (d > 0.15) passes.push([a + R, r2(d)]);
    }
  }
  for (const [yc, d] of passes) out.push({ kind: 'pass', tool: 'E016', depth: r2(d), a: [r2(xa), r2(yc)], b: [r2(xb), r2(yc)], note });
}

/** Subtract x-intervals (closed) from [a, b]. */
function spans(a: number, b: number, cut: [number, number][]): [number, number][] {
  let out: [number, number][] = [[a, b]];
  for (const [c0, c1] of cut) out = out.flatMap(([s, e]) => (c1 <= s || c0 >= e ? [[s, e]] : [...(c0 > s ? [[s, c0]] : []), ...(c1 < e ? [[c1, e]] : [])]) as [number, number][]);
  return out.filter(([s, e]) => e - s > TOOLS.E016.d + 0.5);
}
/** Board passes run past the part edge into the blank margin so the board ends are square (facings cover them). */
function runOff(p: LetterboxParams, a: number, b: number): [number, number] {
  const R = TOOLS.E016.d / 2; if (p.margin < R + 2) throw new Error('blank margin too small for board run-off');
  return [a - R - 1, b + R + 1];
}

/**
 * Weatherboards across a face. Boards are laid out in WORLD heights (from the floor underside) so every
 * part lines up: a part whose y = 0 sits at world height yOff gets the same board lines. Keep-out
 * rectangles [x0,y0,x1,y1] (part coords) stay flat. h = part height (passes past it run into the margin).
 */
function weatherboards(p: LetterboxParams, d: Derived, x0: number, x1: number, keep: number[][], note: string, yOff = 0, h = Infinity): Feature[] {
  const out: Feature[] = [], R = TOOLS.E016.d / 2;
  for (let i = 0; i < d.boards; i++) {
    const yb = p.base + i * p.exposure - yOff, yt = yb + p.exposure;
    if (yt <= 0 || yb >= h) continue;
    const cut = keep.filter((k) => k[1] < yt && k[3] > yb).map((k) => [k[0], k[2]] as [number, number]);
    const band: Feature[] = [];
    for (const [s, e] of spans(x0, x1, cut)) boardPasses(p, yb, yt, s, e, band, `${note} board ${i + 1}`);
    out.push(...band.filter((f) => f.kind === 'pass' && f.a[1] > -R && f.a[1] < h + R));
  }
  return out;
}

function windowFeatures(p: LetterboxParams, cx: number): Feature[] {
  const x0 = cx - p.winW / 2, x1 = cx + p.winW / 2, y0 = p.winSill, y1 = p.winSill + p.winH, ym = (y0 + y1) / 2;
  const panes = [rect(x0, ym + p.meetingRail / 2, x1, y1), rect(x0, y0, x1, ym - p.meetingRail / 2)];
  return panes.map((pn, i) => p.glazing === 'through'
    ? { kind: 'through', tool: 'E016', depth: r2(p.T - p.onion), poly: pn, note: `window ${i ? 'lower' : 'upper'} sash (onion skin, acrylic behind)` } as Feature
    : { kind: 'pocket', tool: 'E016', depth: p.paneDepth, poly: pn, note: `window ${i ? 'lower' : 'upper'} sash` } as Feature);
}

/** Board-and-batten gable: recessed bays between battens inside the triangle; keep = [x0,y0,x1,y1] stays flat (mail plate). */
function gableBays(p: LetterboxParams, keep?: number[]): Feature[] {
  const out: Feature[] = [];
  const t = Math.tan(rad(p.pitch)), y0 = p.Hw + p.gableBand;
  const off = p.barge / Math.cos(rad(p.pitch));
  const topAt = (x: number) => p.Hw + Math.min(x, p.W - x) * t - off;
  const n = Math.round(p.W / p.battenPitch), pitch = p.W / n;
  for (let i = 0; i < n; i++) {
    const xa = i * pitch + p.battenW / 2, xb = (i + 1) * pitch - p.battenW / 2;
    let yb = y0;
    if (keep && xb > keep[0] && xa < keep[2]) yb = keep[3] + p.battenW;     // bay starts above the plate
    const ha = topAt(xa), hb = topAt(xb), hm = (xa < p.W / 2 && xb > p.W / 2) ? topAt(p.W / 2) : -1;
    if (Math.max(ha, hb, hm) - yb < TOOLS.E016.d + 2) continue;
    // clip the bay's sloped top to yb where the rake is lower than yb
    const poly: Pt[] = [];
    const pts: Pt[] = [[xa, Math.max(ha, yb)], ...(hm > 0 ? [[p.W / 2, hm] as Pt] : []), [xb, Math.max(hb, yb)]];
    poly.push([xa, yb], [xb, yb]);
    if (hb < yb) { const xc = p.W - (yb - p.Hw + off) / t; poly.push([Math.max(xa, Math.min(xb, xc)), yb]); }
    for (const q of [...pts].reverse()) if (q[1] > yb) poly.push(q);
    if (ha < yb) { const xc = (yb - p.Hw + off) / t; poly.push([Math.max(xa, Math.min(xb, xc)), yb]); }
    const pl = poly.map(([x, y]) => [r2(x), r2(y)] as Pt).filter((q, k, a) => k === 0 || q[0] !== a[k - 1][0] || q[1] !== a[k - 1][1]);
    const area = Math.abs(pl.reduce((a, q, k) => a + q[0] * pl[(k + 1) % pl.length][1] - pl[(k + 1) % pl.length][0] * q[1], 0)) / 2;
    const ys = pl.map((q) => q[1]);
    if (pl.length >= 3 && area > 200 && Math.max(...ys) - Math.min(...ys) > TOOLS.E016.d + 2) out.push({ kind: 'pocket', tool: 'E016', depth: p.bayDepth, poly: pl, note: `gable bay ${i + 1}` });
  }
  return out;
}

/** Equilateral pointed arch over [a, b] springing at s: points from (a, s) over the peak to (b, s). */
function gothic(a: number, b: number, s: number, n = 8): Pt[] {
  const w = b - a, out: Pt[] = [];
  for (let k = 0; k <= n; k++) { const th = Math.PI - (Math.PI / 3) * (k / n); out.push([r2(b + w * Math.cos(th)), r2(s + w * Math.sin(th))]); }
  for (let k = 1; k <= n; k++) { const th = Math.PI / 3 - (Math.PI / 3) * (k / n); out.push([r2(a + w * Math.cos(th)), r2(s + w * Math.sin(th))]); }
  return out;
}

export function buildParts(p: LetterboxParams = DEFAULTS): { parts: Part[]; d: Derived } {
  const d = derive(p);
  const T = p.T, cut = r2(T + 0.2), skin = r2(T - p.onion), W = p.W, cx = W / 2, P = d.porch;
  const pent: Pt[] = [[0, 0], [W, 0], [W, p.Hw], [r2(cx), r2(d.apexY)], [0, p.Hw]];
  const parts: Part[] = [];
  const bb = (o: Pt[]): [number, number] => [r2(Math.max(...o.map((q) => q[0])) - Math.min(...o.map((q) => q[0]))), r2(Math.max(...o.map((q) => q[1])) - Math.min(...o.map((q) => q[1])))];
  const plate = [cx - p.plateW / 2, (d.slotY0 + d.slotY1) / 2 - p.plateH / 2, cx + p.plateW / 2, (d.slotY0 + d.slotY1) / 2 + p.plateH / 2];

  // ---------- FRONT ----------
  {
    const f: Feature[] = [];
    const wl = cx - p.winX, wr = cx + p.winX;
    const winKeep = (c: number) => [c - p.winW / 2 - p.winFrame, p.winSill - p.winFrame - 4, c + p.winW / 2 + p.winFrame, p.winSill + p.winH + p.winFrame];
    const keep = [winKeep(wl), winKeep(wr), [cx - P.FW / 2 - 1, 0, cx + P.FW / 2 + 1, P.y1 + p.archOv + 1]];
    f.push({ kind: 'through', tool: 'E019', depth: cut, poly: rect(cx - p.slotW / 2, d.slotY0, cx + p.slotW / 2, d.slotY1), note: 'mail slot (R8 corners, under the brass plate)' });
    f.push({ kind: 'through', tool: 'E016', depth: skin, poly: rect(P.x0, P.y0, P.x1, P.y1), note: 'porch opening (onion skin, knock out)' });
    f.push(...gableBays(p, plate));
    f.push(...windowFeatures(p, wl), ...windowFeatures(p, wr));
    f.push(...weatherboards(p, d, ...runOff(p, 0, W), keep, 'front'));
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: pent, note: 'cut out (outside the line, last)' });
    parts.push({ id: 'front', name: 'Front', qty: 1, thick: T, outline: pent, features: f, cnc: true, blank: 'own', size: bb(pent),
      notes: ['Brass MAIL plate screwed over the slot (gravity flap only: NZ Post says no spring flaps), bed it in silicone at the top edge.'] });
  }

  // ---------- BACK (fixed, with the rear door opening) ----------
  {
    const f: Feature[] = [];
    f.push({ kind: 'through', tool: 'E016', depth: skin, poly: rect(d.bd.x0, d.bd.y0, d.bd.x1, d.bd.y1), note: 'rear door opening, R4 corners (onion skin, knock out)' });
    f.push(...gableBays(p));
    f.push(...weatherboards(p, d, ...runOff(p, 0, W), [], 'back'));
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: pent, note: 'cut out' });
    parts.push({ id: 'back', name: 'Back', qty: 1, thick: T, outline: pent, features: f, cnc: true, blank: 'own', size: bb(pent),
      notes: ['Door stop strips glued inside round the opening, lapping it by 8.'] });
    const dw = p.bdW - 2 * p.bdGap, dh = p.bdH - 2 * p.bdGap, o = rect(0, 0, dw, dh);
    const df = [...weatherboards(p, d, ...runOff(p, 0, dw), [], 'rear door', d.bd.y0 + p.bdGap, dh)];
    df.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
    parts.push({ id: 'back-door', name: 'Rear door', qty: 1, thick: T, outline: o, features: df, cnc: true, blank: 'own', size: bb(o),
      notes: [`${p.bdGap} clearance a side (sealed and painted MDF/ply barely moves). Boards line up with the wall. Two 50 brass butt hinges surface-mounted on one side, brass barrel bolt on the other.`] });
  }

  // ---------- SIDES ----------
  {
    const L = d.sideLen, o = rect(0, 0, L, p.Hw);
    for (const side of ['left', 'right']) {
      const f: Feature[] = [...weatherboards(p, d, ...runOff(p, 0, L), [], side)];
      f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
      parts.push({ id: `side-${side}`, name: `Side ${side}`, qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
        notes: ['Fits between front and back; boards line up with them (same exposure from the floor underside).'] });
    }
  }

  // ---------- FLOOR ----------
  {
    const o = rect(0, 0, W - 2 * T, d.sideLen), f: Feature[] = [];
    for (const [x, y] of [[30, 30], [W - 2 * T - 30, 30], [30, 160], [W - 2 * T - 30, 160]])
      f.push({ kind: 'hole', tool: 'E025', depth: cut, c: [r2(x), r2(y)], r: 5, note: 'drain' });
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
    parts.push({ id: 'floor', name: 'Floor', qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
      notes: ['Between the sides on cleats, bottom flush. y = 0 is the back edge. Drains clear of the porch. Screw down into the post plate.'] });
  }

  // ---------- PORCH (recessed box behind the arches) ----------
  {
    const ph = P.y1 + T - T;        // porch walls stand on the box floor (world y = T) up to the ceiling top
    // back wall with the door
    const bw = P.backW, o = rect(0, 0, bw, ph), f: Feature[] = [];
    const dx0 = bw / 2 - p.doorW / 2, dx1 = bw / 2 + p.doorW / 2, dy0 = P.y0 - T, dy1 = dy0 + p.doorH;
    f.push({ kind: 'pocket', tool: 'E016', depth: 1.5, poly: rect(dx0, dy0, dx1, dy1), note: 'door recess' });
    const gl = dy1 - 8 - p.doorH * 0.3;
    for (const [a, b] of [[dx0 + 8, bw / 2 - 2], [bw / 2 + 2, dx1 - 8]]) f.push({ kind: 'pocket', tool: 'E016', depth: 3, poly: rect(a, gl, b, dy1 - 8), note: 'door glass' });
    const gy0 = dy0 + 10, gy1 = gl - 8;
    for (const [a, b] of [[dx0 + 9, bw / 2 - 3], [bw / 2 + 3, dx1 - 9]]) {
      const q = rect(a, gy0, b, gy1);
      for (let k = 0; k < 4; k++) f.push({ kind: 'groove', tool: 'E017', depth: 2.5, a: q[k], b: q[(k + 1) % 4], note: 'door panel' });
    }
    f.push({ kind: 'hole', tool: 'E022', depth: 5, c: [r2(dx1 - 7), r2(dy0 + p.doorH * 0.45)], r: 1.5, note: 'door knob pilot (brass pin)' });
    f.push(...weatherboards(p, d, ...runOff(p, 0, bw), [[dx0 - 8, 0, dx1 + 8, dy1 + 10]], 'porch back', T, ph));
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
    parts.push({ id: 'porch-back', name: 'Porch back wall', qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'smalls', size: bb(o),
      notes: [`Set back ${p.porchDepth} behind the front face, wider than the opening by T each side so the porch sides butt into it. House number 30 (brass) beside the door.`] });
    // sides
    const sl = p.porchDepth - T, so = rect(0, 0, sl, ph);
    const sf = [...weatherboards(p, d, ...runOff(p, 0, sl), [], 'porch side', T, ph), { kind: 'profile', tool: 'E019', depth: cut, poly: so, note: 'cut out' } as Feature];
    parts.push({ id: 'porch-side', name: 'Porch side', qty: 2, thick: T, outline: so, features: sf, cnc: true, blank: 'smalls', size: bb(so),
      notes: ['Behind the front panel, inner face flush with the opening edge, standing on the box floor.'] });
    // floor: wide front band past the wall, narrow tongue into the porch
    const fw = P.FW + 10, a = (fw - p.porchW) / 2, pr = p.floorProj;
    const fo: Pt[] = [[0, 0], [fw, 0], [fw, pr], [r2(fw - a), pr], [r2(fw - a), pr + p.porchDepth], [r2(a), pr + p.porchDepth], [r2(a), pr], [0, pr]];
    parts.push({ id: 'porch-floor', name: 'Porch floor', qty: 1, thick: T, outline: fo, cnc: true, blank: 'smalls', size: bb(fo),
      features: [
        ...Array.from({ length: Math.floor(p.porchW / 12) }, (_, k) => ({ kind: 'groove', tool: 'E017', depth: 0.8, a: [r2(a + 6 + k * 12), 0], b: [r2(a + 6 + k * 12), pr + p.porchDepth], note: 'deck board line' } as Feature)).filter((g) => g.kind === 'groove' && g.a[0] < fw - a - 3),
        { kind: 'profile', tool: 'E019', depth: cut, poly: fo, note: 'cut out' }],
      notes: [`Sits on the box floor (top at world ${2 * T}), front band projects ${pr} past the wall like the photo's porch deck. Paint darker grey.`] });
    parts.push({ id: 'porch-ceiling', name: 'Porch ceiling', qty: 1, thick: T, outline: rect(0, 0, p.porchW, sl), cnc: false, size: [p.porchW, r2(sl)], features: [],
      notes: ['Saw. Between the porch sides, underside flush with the top of the opening.'] });
    // gothic arch frame (thin sheet), applied over the opening
    const FW = P.FW, FH = P.frameH, post = p.archPost, ov = p.archOv;
    const tot = p.porchW - 4 * post, cw = tot / (1 + 2 * p.archNarrow), nw = cw * p.archNarrow;
    const peak = p.porchH - p.archBeam, spring = peak - cw * Math.sin(Math.PI / 3);
    const xs: [number, number][] = []; let x = ov + post;
    for (const w of [nw, cw, nw]) { xs.push([x, x + w]); x += w + post; }
    const ao: Pt[] = [[0, 0]];
    for (const [a1, b1] of xs) ao.push([r2(a1), 0], ...gothic(a1, b1, spring), [r2(b1), 0]);
    ao.push([r2(FW), 0], [r2(FW), r2(FH)], [0, r2(FH)]);
    const thin = r2(p.thinT - p.onion);
    parts.push({ id: 'arch-frame', name: 'Gothic arch frame', qty: 1, thick: p.thinT, outline: ao, cnc: true, blank: 'thin', size: bb(ao),
      features: [{ kind: 'profile', tool: 'E017', depth: thin, poly: ao, note: 'cut out incl. the three arches (onion skin); 3mm so the arch points come out sharp (R1.5)' }],
      notes: [`One piece: 4 posts ${post} wide, centre arch ${r2(cw)} and side arches ${r2(nw)} wide, equilateral pointed arches. Glue over the opening (laps the wall ${ov}), posts stand on the porch floor.`] });
    // porch hood: corrugated, sloped, on the frame top
    const hw = FW + 16, hl = r2(p.hoodD / Math.cos(rad(p.hoodPitch))), ho = rect(0, 0, hw, hl), hf: Feature[] = [];
    if (p.roofStyle === 'corrugated') for (const [xx, dep] of corrugation(p).passes(hw)) hf.push({ kind: 'pass', tool: p.corrTool, depth: dep, a: [xx, -4], b: [xx, r2(hl + 4)], note: 'corrugation' });
    hf.push({ kind: 'profile', tool: 'E019', depth: cut, poly: ho, note: 'cut out' });
    parts.push({ id: 'porch-hood', name: 'Porch hood', qty: 1, thick: T, outline: ho, features: hf, cnc: true, blank: 'smalls', size: bb(ho),
      notes: [`Corrugated like the roof, ${p.hoodPitch} deg fall, back edge bevelled to sit on the wall above the frame, flashed with silicone.`] });
  }

  // ---------- WINDOW AWNINGS ----------
  {
    const aw = p.winW + 2 * p.winFrame + 12, al = r2(p.awnD / Math.cos(rad(p.awnPitch)));
    parts.push({ id: 'awning', name: 'Window awning', qty: 2, thick: 6, outline: rect(0, 0, aw, al), cnc: false, size: [r2(aw), al], features: [],
      notes: [`Saw: 6 ply/MDF ${r2(aw)} x ${al}, ${p.awnPitch} deg fall, back edge bevelled, on two brackets above each window.`] });
    const bw = p.awnD - 4, bh = r2(p.awnD * 0.9);
    const bo: Pt[] = [[0, 0], [0, bh], [bw, bh]];
    for (let k = 1; k < 8; k++) { const th = (Math.PI / 2) * (k / 8); bo.push([r2(bw - bw * Math.sin(th)), r2(bh * Math.cos(th))]); }
    parts.push({ id: 'bracket', name: 'Awning bracket', qty: 4, thick: p.thinT, outline: bo, cnc: true, blank: 'thin', size: bb(bo),
      features: [{ kind: 'profile', tool: 'E017', depth: r2(p.thinT - p.onion), poly: bo, note: 'cut out (onion skin)' }],
      notes: ['Curved knee brackets, two under each awning, on the window frame line.'] });
  }

  // ---------- ROOF (2 identical) ----------
  {
    const Lw = d.roofWidth, Ls = r2(d.roofSlope), o = rect(0, 0, Lw, Ls), f: Feature[] = [], rT = p.roofT;
    if (p.roofStyle === 'corrugated') {
      const R = TOOLS[p.corrTool].d / 2;
      for (const [x, dep] of corrugation(p).passes(Lw)) f.push({ kind: 'pass', tool: p.corrTool, depth: dep, a: [x, r2(-R - 1)], b: [x, r2(Ls + R + 1)], note: 'corrugation' });
    } else {
      const n = Math.floor(Lw / p.roofRib), x0 = (Lw - (n - 1) * p.roofRib) / 2;
      for (let i = 0; i < n; i++) { const x = r2(x0 + i * p.roofRib); f.push({ kind: 'groove', tool: 'E017', depth: p.ribDepth, a: [x, 0], b: [x, Ls], note: 'longrun rib' }); }
    }
    f.push({ kind: 'profile', tool: 'E019', depth: r2(rT + 0.2), poly: o, note: 'cut out' });
    parts.push({ id: 'roof', name: 'Roof panel', qty: 2, thick: rT, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
      notes: ['x along the ridge, y up the slope (eave at y=0). Corrugations run down the slope and out at both ends like the real iron.', 'Ridge: bent zinc/alu ridge flashing bedded in roofing silicone.'] });
  }

  // ---------- SAW / HAND PARTS ----------
  {
    if (p.chimney) {
      const cwid = p.chimneyW, t = Math.tan(rad(p.pitch)), up = p.chimneyUp;
      const ch: Pt[] = [[0, 0], [cwid, r2(cwid * t)], [cwid, r2(cwid * t + up)], [0, r2(cwid * t + up)]];
      parts.push({ id: 'chimney', name: 'Chimney layer', qty: 2, thick: T, outline: ch, cnc: true, blank: 'smalls', size: bb(ch),
        features: [{ kind: 'profile', tool: 'E016', depth: skin, poly: ch, note: 'cut out (onion skin), bottom at roof pitch' }],
        notes: ['Two layers glued face to face, on the right roof slope.'] });
    }
    const dl = r2((140) / Math.cos(rad(30)));
    parts.push({ id: 'deflector', name: 'Mail deflector', qty: 1, thick: 6, outline: rect(0, 0, W - 2 * T, dl), cnc: false, size: [W - 2 * T, dl], features: [],
      notes: ['6 ply, between the sides under the slot, falling 30 deg to the back so mail slides off the porch top to the floor behind it.'] });
    parts.push({ id: 'cleat', name: 'Corner cleat', qty: 4, thick: 18, outline: rect(0, 0, 18, p.Hw - T), cnc: false, size: [18, r2(p.Hw - T)], features: [],
      notes: ['18 x 18 H3.2 pine, all four inside corners.'] });
    parts.push({ id: 'floor-cleat', name: 'Floor cleat', qty: 2, thick: 18, outline: rect(0, 0, 18, d.sideLen), cnc: false, size: [18, d.sideLen], features: [],
      notes: ['Along the inside bottom of each side, the floor sits on them.'] });
    parts.push({ id: 'facing', name: 'Corner facing', qty: 8, thick: p.facingT, outline: rect(0, 0, p.facing, p.Hw - p.base), cnc: false, size: [p.facing, r2(p.Hw - p.base)], features: [],
      notes: ['All four corners, a strip on each face (one covers the other\'s edge), over the board ends. Skirt band left clear.'] });
    parts.push({ id: 'door-stop', name: 'Rear door stop', qty: 1, thick: 9, outline: rect(0, 0, 2 * (p.bdW + p.bdH) + 40, 20), cnc: false, size: [r2(2 * (p.bdW + p.bdH) + 40), 20], features: [],
      notes: ['9 x 20 strip cut into 4, glued inside the back round the opening, lapping it 8.'] });
    parts.push({ id: 'plate', name: 'Post plate', qty: 1, thick: T, outline: rect(0, 0, 160, 160), cnc: false, size: [160, 160], features: [],
      notes: [`On a 100x100 H4 post, top ${r2(d.postTop)} above the ground, puts the slot centre at ${p.slotHeightTarget}. Post length = that + 600 in concrete.`] });
  }
  return { parts, d };
}

/**
 * Corrugated iron: a sine of wavelength corrPitch, crest to trough corrDepth, cut with a ball nose
 * rastered down the slope. Each pass's tip depth is the deepest the ball can go without cutting
 * into the sine anywhere under it (no gouging), so a ball bigger than the trough curve leaves
 * shallower troughs rather than wrong crests. Crest centred on the panel middle.
 */
export function corrugation(p: LetterboxParams) {
  const r = TOOLS[p.corrTool].d / 2, A = p.corrDepth / 2, L = p.corrPitch;
  const surf = (x: number) => -A * (1 - Math.cos((2 * Math.PI * x) / L));      // 0 at crests, -depth in troughs
  const tipAt = (xc: number) => { let zc = -Infinity; for (let k = -40; k <= 40; k++) { const dx = (r * k) / 40; zc = Math.max(zc, surf(xc + dx) + Math.sqrt(Math.max(0, r * r - dx * dx))); } return zc - r; };
  const trough = -tipAt(L / 2);
  return {
    trough,
    passes(width: number): [number, number][] {
      const out: [number, number][] = [], mid = width / 2;
      const n0 = Math.ceil((mid + r + 1) / p.corrStep);
      for (let k = -n0; k <= n0; k++) {
        const x = mid + k * p.corrStep; if (x < -r - 1 || x > width + r + 1) continue;
        const dep = -tipAt(x - mid);
        if (dep > 0.03) out.push([r2(x), Math.round(dep * 1000) / 1000]);
      }
      return out;
    },
  };
}

function circlePoly(cx: number, cy: number, r: number, n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => [r2(cx + r * Math.cos((2 * Math.PI * i) / n)), r2(cy + r * Math.sin((2 * Math.PI * i) / n))] as Pt);
}

// ---------------------------------------------------------------- outputs

export function cutList(parts: Part[]): string {
  const rows = parts.map((q) => `| ${q.name} | ${q.qty} | ${q.size[0]} x ${q.size[1]} x ${q.thick} | ${q.cnc ? (q.blank === 'smalls' ? 'CNC (smalls blank)' : q.blank === 'thin' ? 'CNC (thin sheet blank)' : 'CNC') : 'saw / hand'} |`);
  return ['| Part | Qty | Size (L x W x T) | Made on |', '|---|---|---|---|', ...rows].join('\n');
}

/** Tool, depth and cut length check per part. */
export function toolCheck(parts: Part[]): string[] {
  const out: string[] = [];
  for (const q of parts) for (const f of q.features) {
    const t = TOOLS[f.tool]; if (!t) { out.push(`${q.name}: unknown tool ${f.tool}`); continue; }
    if (f.depth > t.cut) out.push(`${q.name}: ${f.note} ${f.depth} deep > ${f.tool} cut length ${t.cut}`);
  }
  return out;
}

/** Machining summary: steps per tool in order, with path length. */
export function opsSummary(q: Part): { tool: string; kind: string; count: number; depths: string; length: number }[] {
  const m = new Map<string, { tool: string; kind: string; count: number; ds: Set<number>; length: number }>();
  for (const f of q.features) {
    const k = `${f.tool}|${f.kind}`; const e = m.get(k) ?? { tool: f.tool, kind: f.kind, count: 0, ds: new Set<number>(), length: 0 };
    e.count++; e.ds.add(f.depth);
    if (f.kind === 'pass' || f.kind === 'groove') e.length += Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    else if (f.kind !== 'hole') e.length += perim(f.poly);
    m.set(k, e);
  }
  return [...m.values()].map((e) => ({ tool: e.tool, kind: e.kind, count: e.count, length: Math.round(e.length), depths: [...e.ds].sort((a, b) => a - b).map((x) => (x > 5 ? x : x.toFixed(2))).join(', ').slice(0, 60) }));
}
const perim = (p: Pt[]) => p.reduce((s, q, i) => s + Math.hypot(p[(i + 1) % p.length][0] - q[0], p[(i + 1) % p.length][1] - q[1]), 0);

/** R12 ASCII DXF: one layer per operation, named KIND_TOOL_Z-depth (Shane assigns the Maestro op per layer). */
export function toDxf(q: Part): string {
  const L: string[] = ['0', 'SECTION', '2', 'ENTITIES'];
  const layer = (f: Feature | { kind: string; tool: string; depth: number }) => `${f.kind.toUpperCase()}_${f.tool}_Z-${String(f.depth).replace('.', 'p')}`;
  const poly = (pts: Pt[], lay: string, closed: boolean) => {
    L.push('0', 'POLYLINE', '8', lay, '66', '1', '70', closed ? '1' : '0');
    for (const [x, y] of pts) L.push('0', 'VERTEX', '8', lay, '10', String(x), '20', String(y), '30', '0');
    L.push('0', 'SEQEND', '8', lay);
  };
  poly(q.outline, 'OUTLINE', true);
  for (const f of q.features) {
    const lay = layer(f);
    if (f.kind === 'pass' || f.kind === 'groove') L.push('0', 'LINE', '8', lay, '10', String(f.a[0]), '20', String(f.a[1]), '30', '0', '11', String(f.b[0]), '21', String(f.b[1]), '31', '0');
    else if (f.kind === 'hole') L.push('0', 'CIRCLE', '8', lay, '10', String(f.c[0]), '20', String(f.c[1]), '30', '0', '40', String(f.r));
    else poly(f.poly, lay, true);
  }
  L.push('0', 'ENDSEC', '0', 'EOF');
  return L.join('\r\n') + '\r\n';
}

/** Depth map (mm below the face, NaN = cut through or outside) on a grid of `step` mm, for renders. */
export function depthMap(q: Part, step = 1): { nx: number; ny: number; step: number; x0: number; y0: number; z: Float32Array } {
  const xs = q.outline.map((p) => p[0]), ys = q.outline.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const nx = Math.round((Math.max(...xs) - x0) / step) + 1, ny = Math.round((Math.max(...ys) - y0) / step) + 1;
  const z = new Float32Array(nx * ny);
  const T = q.thick;
  const at = (i: number, j: number) => [x0 + i * step, y0 + j * step] as Pt;
  // outside the outline
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!inPoly(at(i, j), q.outline, 0.01)) z[j * nx + i] = NaN;
  const box = (pts: Pt[], pad: number) => ({ i0: Math.max(0, Math.floor((Math.min(...pts.map((p) => p[0])) - pad - x0) / step)), i1: Math.min(nx - 1, Math.ceil((Math.max(...pts.map((p) => p[0])) + pad - x0) / step)),
    j0: Math.max(0, Math.floor((Math.min(...pts.map((p) => p[1])) - pad - y0) / step)), j1: Math.min(ny - 1, Math.ceil((Math.max(...pts.map((p) => p[1])) + pad - y0) / step)) });
  const set = (k: number, dd: number) => { if (Number.isNaN(z[k])) return; z[k] = dd >= T - 0.01 ? NaN : Math.max(z[k], dd); };
  for (const f of q.features) {
    if (f.kind === 'profile') continue;
    if (f.kind === 'pocket' || f.kind === 'through') {
      const b = box(f.poly, 0); for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) if (inPoly(at(i, j), f.poly, 0)) set(j * nx + i, f.kind === 'through' ? T : f.depth);
    } else if (f.kind === 'pass' || f.kind === 'groove') {
      const R = TOOLS[f.tool].d / 2, ball = TOOLS[f.tool].ball, b = box([f.a, f.b], R);
      for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) {
        const u = segDist(at(i, j), f.a, f.b); if (u > R) continue;
        const dd = ball ? f.depth - (R - Math.sqrt(R * R - u * u)) : f.depth; if (dd > 0) set(j * nx + i, dd);
      }
    } else if (f.kind === 'hole') {
      const b = box([f.c], f.r); for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) { const p = at(i, j); if (Math.hypot(p[0] - f.c[0], p[1] - f.c[1]) <= f.r) set(j * nx + i, f.depth); }
    }
  }
  return { nx, ny, step, x0, y0, z };
}

function inPoly([x, y]: Pt, poly: Pt[], tol: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (segDist([x, y], poly[i], poly[j]) <= tol) return true;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Program sheet SVG: outline, toolpaths coloured by tool, op table. */
export function programSvg(q: Part, title: string): string {
  const col: Record<string, string> = { E010: '#8f2d56', E026: '#8f2d56', E019: '#d1495b', E016: '#00798c', E017: '#edae49', E025: '#30638e', E022: '#6a4c93' };
  const [w, h] = q.size, pad = 30, sc = Math.min(700 / w, 520 / h), W = w * sc + 2 * pad, tableH = 26 + 18 * opsSummary(q).length;
  const H = h * sc + 2 * pad + tableH + 40;
  const X = (x: number) => pad + x * sc, Y = (y: number) => pad + 30 + (h - y) * sc;
  const pts = (p: Pt[]) => p.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  const s: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(W, 560).toFixed(0)}" height="${H.toFixed(0)}" font-family="Helvetica,Arial,sans-serif" font-size="12">`,
    `<rect width="100%" height="100%" fill="#fff"/>`, `<text x="${pad}" y="22" font-size="16" font-weight="bold">${esc(title)}</text>`,
    `<polygon points="${pts(q.outline)}" fill="#f3ead8" stroke="#333" stroke-width="1"/>`];
  for (const f of q.features) {
    const c = col[f.tool] ?? '#000';
    if (f.kind === 'pass' || f.kind === 'groove') {
      const wpx = Math.max(0.6, TOOLS[f.tool].d * sc * (f.kind === 'pass' ? 0.25 : 0.6));
      s.push(`<line x1="${X(f.a[0]).toFixed(1)}" y1="${Y(f.a[1]).toFixed(1)}" x2="${X(f.b[0]).toFixed(1)}" y2="${Y(f.b[1]).toFixed(1)}" stroke="${c}" stroke-width="${wpx.toFixed(2)}" opacity="${(0.35 + 0.65 * Math.min(1, f.depth / 3)).toFixed(2)}"/>`);
    } else if (f.kind === 'hole') s.push(`<circle cx="${X(f.c[0]).toFixed(1)}" cy="${Y(f.c[1]).toFixed(1)}" r="${Math.max(1.5, f.r * sc).toFixed(1)}" fill="${c}"/>`);
    else if (f.kind === 'profile') s.push(`<polygon points="${pts(f.poly)}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="6 3"/>`);
    else s.push(`<polygon points="${pts(f.poly)}" fill="${c}" fill-opacity="${f.kind === 'through' ? 0.75 : 0.35}" stroke="${c}" stroke-width="1"/>`);
  }
  let ty = Y(0) + 28;
  s.push(`<text x="${pad}" y="${ty}" font-weight="bold" font-family="Menlo,Consolas,monospace" xml:space="preserve">   # Tool          Kind      Count    Depths (mm)                         Path m</text>`);
  for (const [i, o] of opsSummary(q).entries()) {
    ty += 18;
    s.push(`<rect x="${pad}" y="${ty - 10}" width="10" height="10" fill="${col[o.tool]}"/><text x="${pad + 16}" y="${ty}" font-family="Menlo,Consolas,monospace" xml:space="preserve">${String(i + 1).padEnd(5)}${(o.tool + ' ' + TOOLS[o.tool].what).padEnd(14)}${o.kind.padEnd(10)}${String(o.count).padStart(5)}    ${esc(o.depths).padEnd(36)}${(o.length / 1000).toFixed(1)}</text>`);
  }
  s.push('</svg>');
  return s.join('\n');
}
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
