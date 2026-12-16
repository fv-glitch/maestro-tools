/**
 * Parametric weatherboard letterbox (a model of a 1920s gable-fronted bungalow: weatherboard walls,
 * board-and-batten gable, two hooded double-hung windows, porch door with pointed-arch fretwork).
 *
 * Pure geometry: one set of named parameters -> parts, cut list, per-part machining features
 * (outline, through cuts, pockets, cutter passes, grooves, holes), DXF per part and a depth map
 * for renders. Nothing here writes a .pgmx: programs are built from Shane's proven steps on the
 * Maestro PC (CLAUDE.md rule 5). Everything is UNTESTED until a test piece is cut.
 *
 * Part frame: x across the part, y up the part, outside face up (z = 0), cuts go to negative z.
 * All panels are machined on ONE face only (outside); joints are glue + stainless screws into
 * internal corner cleats, so no flip programs are needed.
 *
 * Tools (def.tlgx in the project programs, SinkingLength = usable cut length):
 *   E019 16mm (95)  outlines, mail slot          E016 8mm (38)  pockets, weatherboard passes
 *   E017 3mm (15)   door and roof grooves         E025 10mm drill (50)  drains, chimney pots
 *   E022 3mm drill (40) door knob pilot
 * Feed ranges are NOT in def.tlgx (Maestro's tool database holds them); programs must take feeds
 * from proven steps for the same tool.
 */

export type Pt = [number, number];

export interface LetterboxParams {
  T: number;            // sheet thickness (all CNC parts)
  W: number;            // body width (front panel width)
  D: number;            // body depth, front face to back face
  Hw: number;           // wall height, floor underside to eave line
  pitch: number;        // roof pitch, degrees
  eaveOH: number;       // roof overhang past the side walls, horizontal
  gableOH: number;      // roof overhang past the front and back faces
  base: number;         // plain skirt band at the bottom of the walls
  facing: number;       // applied corner facing width (strip glued over the board ends)
  facingT: number;      // corner facing thickness
  exposure: number;     // weatherboard exposure (board height on the wall)
  lap: number;          // weatherboard lap depth (deepest cut, under the board above)
  boardStyle: 'bevel' | 'step';
  stepover: number;     // bevel pass spacing (E016)
  slotW: number; slotH: number; slotTop: number;   // mail slot, slotTop = gap from slot top to eave line
  frieze: number;       // plain band under the slot
  winW: number; winH: number; winSill: number; winX: number;  // window pane area, sill height, centre offset from middle
  winFrame: number; meetingRail: number; paneDepth: number; glazing: 'recess' | 'through';
  doorW: number; doorH: number;
  porchPost: number; porchGap: number; porchH: number; porchBeam: number;
  gableBand: number; barge: number; battenPitch: number; battenW: number; bayDepth: number;
  roofRib: number; ribDepth: number;
  roofStyle: 'corrugated' | 'ribs';  // corrugated = ball nose raster of a sine; ribs = E017 grooves
  roofT: number;        // roof panel thickness
  corrTool: 'E010' | 'E026';         // ball nose: E010 6mm (default) or E026 3mm
  corrPitch: number;    // corrugation wavelength (crest to crest)
  corrDepth: number;    // crest to trough
  corrStep: number;     // ball nose stepover across the ribs
  chimney: boolean; chimneyW: number; chimneyUp: number; chimneyX: number;
  plaqueW: number; plaqueH: number;
  slotHeightTarget: number;  // NZ Post: slot 900..1200 above ground
  margin: number;            // blank margin round each CNC part
  onion: number;             // skin left on the smalls blank
}

export const DEFAULTS: LetterboxParams = {
  T: 18, W: 420, D: 320, Hw: 300, pitch: 22, eaveOH: 35, gableOH: 25,
  base: 20, facing: 20, facingT: 6, exposure: 16, lap: 2.5, boardStyle: 'bevel', stepover: 2,
  slotW: 260, slotH: 40, slotTop: 10, frieze: 8,
  winW: 56, winH: 120, winSill: 70, winX: 135, winFrame: 8, meetingRail: 6, paneDepth: 3, glazing: 'recess',
  doorW: 56, doorH: 140, porchPost: 8, porchGap: 14, porchH: 178, porchBeam: 14,
  gableBand: 10, barge: 10, battenPitch: 36, battenW: 6, bayDepth: 1.5,
  roofRib: 16, ribDepth: 1,
  roofStyle: 'corrugated', roofT: 18, corrTool: 'E010', corrPitch: 12, corrDepth: 2.5, corrStep: 1,
  chimney: true, chimneyW: 40, chimneyUp: 45, chimneyX: 110,
  plaqueW: 54, plaqueH: 30,
  slotHeightTarget: 1050, margin: 15, onion: 0.5,
};

export const TOOLS: Record<string, { d: number; cut: number; what: string; ball?: boolean }> = {
  E010: { d: 6, cut: 30, what: '6mm ball', ball: true }, E026: { d: 3, cut: 21, what: '3mm ball', ball: true },
  E019: { d: 16, cut: 95, what: '16mm' }, E016: { d: 8, cut: 38, what: '8mm' }, E017: { d: 3, cut: 15, what: '3mm' },
  E025: { d: 10, cut: 50, what: '10mm drill' }, E022: { d: 3, cut: 40, what: '3mm drill' },
};

export type Feature =
  | { kind: 'profile'; tool: string; depth: number; poly: Pt[]; note: string }             // outside cut along the outline
  | { kind: 'through'; tool: string; depth: number; poly: Pt[]; note: string }             // inside cut-out
  | { kind: 'pocket'; tool: string; depth: number; poly: Pt[]; note: string }
  | { kind: 'pass'; tool: string; depth: number; a: Pt; b: Pt; note: string }               // cutter centre line
  | { kind: 'groove'; tool: string; depth: number; a: Pt; b: Pt; note: string }
  | { kind: 'hole'; tool: string; depth: number; c: Pt; r: number; note: string };

export interface Part {
  id: string; name: string; qty: number; thick: number;
  outline: Pt[];               // part outline, outside face view
  features: Feature[];         // in machining order
  cnc: boolean; blank?: 'own' | 'smalls'; notes: string[];
  size: [number, number];      // bounding box
}

const rad = (d: number) => (d * Math.PI) / 180;
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const r2 = (n: number) => Math.round(n * 100) / 100;

export interface Derived {
  rise: number; apexY: number; slotY0: number; slotY1: number; boardTop: number; boards: number;
  roofSlope: number; roofWidth: number; sideLen: number; inner: [number, number, number];
  postTop: number; warnings: string[];
}

export function derive(p: LetterboxParams): Derived {
  const rise = (p.W / 2) * Math.tan(rad(p.pitch));
  const slotY1 = p.Hw - p.slotTop, slotY0 = slotY1 - p.slotH;
  const boardTop = slotY0 - p.frieze;
  const boards = Math.floor((boardTop - p.base) / p.exposure);
  const roofSlope = (p.W / 2 + p.eaveOH) / Math.cos(rad(p.pitch));
  const inner: [number, number, number] = [p.W - 2 * p.T, p.D - 2 * p.T, p.Hw - p.T];
  const warnings: string[] = [];
  const winOuter = p.winW / 2 + p.winFrame;
  if (p.winX - winOuter < p.doorW / 2 + p.porchGap + p.porchPost + 6) warnings.push('windows overlap the porch: reduce winX or the porch');
  if (p.winX + winOuter > p.W / 2 - p.facing - 6) warnings.push('windows run into the corner facings');
  if (p.slotW > p.W - 2 * p.facing - 20) warnings.push('mail slot wider than the wall between the facings');
  if (inner[0] < 297 && inner[1] < 297) warnings.push('A4 cannot lie flat inside (needs 297 one way)');
  if (Math.min(inner[0], inner[1]) < 210) warnings.push('inside smaller than A4 width (210)');
  if (p.slotW < 240) warnings.push('NZ Post: slot must take A4 magazines unfolded (keep >= 240 wide)');
  if (p.winSill + p.winH + p.winFrame + 14 > slotY0 - p.frieze + p.exposure) warnings.push('window hood runs into the slot frieze');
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
  return { rise, apexY: p.Hw + rise, slotY0, slotY1, boardTop, boards, roofSlope, roofWidth: p.D + 2 * p.gableOH, sideLen: p.D - 2 * p.T, inner, postTop, warnings };
}

/** Bevel weatherboard passes for one board band [yb, yt] between x0..x1 (region edges, not cutter centres). */
function boardPasses(p: LetterboxParams, yb: number, yt: number, x0: number, x1: number, out: Feature[], note: string) {
  const R = TOOLS.E016.d / 2;
  const xa = x0 + R, xb = x1 - R; if (xb - xa < 1) return;
  // top pass: full lap depth under the butt of the board above
  const passes: [number, number][] = [[yt - R, p.lap]];
  if (p.boardStyle === 'bevel') {
    // tread k covers [a, a+s]; cutter centred at a+R so its swath ends at the tread bottom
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

/** Weatherboards across a wall face: keep-out rectangles [x0,y0,x1,y1] stay flat. */
function weatherboards(p: LetterboxParams, d: Derived, x0: number, x1: number, keep: number[][], note: string): Feature[] {
  const out: Feature[] = [];
  for (let i = 0; i < d.boards; i++) {
    const yb = p.base + i * p.exposure, yt = yb + p.exposure;
    const cut = keep.filter((k) => k[1] < yt && k[3] > yb).map((k) => [k[0], k[2]] as [number, number]);
    for (const [s, e] of spans(x0, x1, cut)) boardPasses(p, yb, yt, s, e, out, `${note} board ${i + 1}`);
  }
  // shallow passes first, lap pass last (each board's passes are already shallow-last; sort deep->shallow is not needed)
  return out;
}

function windowFeatures(p: LetterboxParams, cx: number): Feature[] {
  const x0 = cx - p.winW / 2, x1 = cx + p.winW / 2, y0 = p.winSill, y1 = p.winSill + p.winH, ym = (y0 + y1) / 2;
  const f: Feature[] = [];
  const panes = [rect(x0, ym + p.meetingRail / 2, x1, y1), rect(x0, y0, x1, ym - p.meetingRail / 2)];
  for (const [i, pn] of panes.entries())
    f.push(p.glazing === 'through'
      ? { kind: 'through', tool: 'E016', depth: r2(p.T + 0.2), poly: pn, note: `window ${i ? 'lower' : 'upper'} sash (acrylic behind)` }
      : { kind: 'pocket', tool: 'E016', depth: p.paneDepth, poly: pn, note: `window ${i ? 'lower' : 'upper'} sash` });
  return f;
}

/** Board-and-batten gable: recessed bays between battens inside the triangle (inset by barge + band). */
function gableBays(p: LetterboxParams, d: Derived, mirror: boolean): Feature[] {
  const out: Feature[] = [];
  const t = Math.tan(rad(p.pitch)), y0 = p.Hw + p.gableBand;
  // inner triangle: rake lines inset by `barge` measured square to the rake
  const off = p.barge / Math.cos(rad(p.pitch));
  const topAt = (x: number) => p.Hw + Math.min(x, p.W - x) * t - off;
  const plaque = { x0: p.W / 2 - p.plaqueW / 2, x1: p.W / 2 + p.plaqueW / 2, y1: y0 + p.plaqueH };
  const n = Math.round(p.W / p.battenPitch);
  const pitch = p.W / n;
  for (let i = 0; i < n; i++) {
    const xa = i * pitch + p.battenW / 2, xb = (i + 1) * pitch - p.battenW / 2;
    const ha = topAt(xa), hb = topAt(xb), hm = (xa < p.W / 2 && xb > p.W / 2) ? topAt(p.W / 2) : -1;
    if (Math.max(ha, hb, hm) - y0 < TOOLS.E016.d + 2) continue;    // too small for the 8mm
    const poly: Pt[] = [[xa, y0], [xb, y0], [xb, Math.max(hb, y0)]];
    if (hm > 0) poly.push([p.W / 2, hm]);
    poly.push([xa, Math.max(ha, y0)]);
    let pl = poly.map(([x, y]) => [r2(x), r2(y)] as Pt).filter((q, k, a) => k === 0 || q[0] !== a[k - 1][0] || q[1] !== a[k - 1][1]);
    // plaque (number board) stays flat: bays over it start above it
    if (!mirror && xb > plaque.x0 && xa < plaque.x1) pl = pl.map(([x, y]) => [x, y === r2(y0) ? r2(plaque.y1 + p.battenW) : y] as Pt);
    if (pl.length >= 3 && Math.max(...pl.map((q) => q[1])) - Math.min(...pl.map((q) => q[1])) >= TOOLS.E016.d + 2)
      out.push({ kind: 'pocket', tool: 'E016', depth: p.bayDepth, poly: pl, note: `gable bay ${i + 1}` });
  }
  return out;
}

export function buildParts(p: LetterboxParams = DEFAULTS): { parts: Part[]; d: Derived } {
  const d = derive(p);
  const T = p.T, cut = r2(T + 0.2), W = p.W;
  const pent: Pt[] = [[0, 0], [W, 0], [W, p.Hw], [W / 2, r2(d.apexY)], [0, p.Hw]];
  const parts: Part[] = [];
  const bb = (o: Pt[]): [number, number] => [r2(Math.max(...o.map((q) => q[0])) - Math.min(...o.map((q) => q[0]))), r2(Math.max(...o.map((q) => q[1])) - Math.min(...o.map((q) => q[1])))];

  // ---------- FRONT ----------
  {
    const f: Feature[] = [];
    const cx = W / 2, wl = cx - p.winX, wr = cx + p.winX;
    const porchHalf = p.doorW / 2 + p.porchGap + p.porchPost;
    const winKeep = (c: number) => [c - p.winW / 2 - p.winFrame, p.winSill - p.winFrame - 4, c + p.winW / 2 + p.winFrame, p.winSill + p.winH + p.winFrame];
    const keep = [winKeep(wl), winKeep(wr), [cx - porchHalf, 0, cx + porchHalf, p.porchH + 2]];
    f.push({ kind: 'through', tool: 'E019', depth: cut, poly: rect(r2(cx - p.slotW / 2), r2(d.slotY0), r2(cx + p.slotW / 2), r2(d.slotY1)), note: 'mail slot (R8 corners)' });
    f.push(...gableBays(p, d, false));
    f.push(...windowFeatures(p, wl), ...windowFeatures(p, wr));
    // door: recessed glazed top panel + two lower panels as 3mm grooves, knob pilot
    const dx0 = cx - p.doorW / 2, dx1 = cx + p.doorW / 2, dy0 = p.base, dy1 = p.base + p.doorH;
    f.push({ kind: 'pocket', tool: 'E016', depth: 1.5, poly: rect(dx0, dy0, dx1, dy1), note: 'door recess (set back in the porch)' });
    f.push({ kind: 'pocket', tool: 'E016', depth: 3, poly: rect(dx0 + 8, dy1 - 8 - p.doorH * 0.3, dx1 - 8, dy1 - 8), note: 'door glass' });
    const gy0 = dy0 + 10, gy1 = dy1 - 16 - p.doorH * 0.3, gx = [dx0 + 9, cx - 3, cx + 3, dx1 - 9];
    for (const [a, b] of [[gx[0], gx[1]], [gx[2], gx[3]]]) {
      const q = rect(r2(a), r2(gy0), r2(b), r2(gy1));
      for (let k = 0; k < 4; k++) f.push({ kind: 'groove', tool: 'E017', depth: 2.5, a: q[k], b: q[(k + 1) % 4], note: 'door panel' });
    }
    f.push({ kind: 'hole', tool: 'E022', depth: 5, c: [r2(dx1 - 7), r2(dy0 + p.doorH * 0.48)], r: 1.5, note: 'door knob pilot (brass pin)' });
    f.push(...weatherboards(p, d, ...runOff(p, 0, W), keep, 'front'));
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: pent, note: 'cut out (outside the line, last)' });
    parts.push({ id: 'front', name: 'Front', qty: 1, thick: T, outline: pent, features: f, cnc: true, blank: 'own', size: bb(pent),
      notes: ['Number "30" goes on the flat plaque at the bottom of the gable (V-carve later, or brass numerals).'] });
  }

  // ---------- SIDES ----------
  {
    const L = d.sideLen, o = rect(0, 0, L, p.Hw);
    for (const side of ['left', 'right']) {
      const f: Feature[] = [...weatherboards(p, d, ...runOff(p, 0, L), [], side)];
      f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
      parts.push({ id: `side-${side}`, name: `Side ${side}`, qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
        notes: [`Fits between front and back; boards line up with the front (same exposure from the bottom).`] });
    }
    // flush the board heights: front boards start at p.base, sides too (floor underside = 0 on both)
  }

  // ---------- FLOOR ----------
  {
    const o = rect(0, 0, W - 2 * T, d.sideLen), f: Feature[] = [];
    const ix = 30, iy = 30;
    for (const [x, y] of [[ix, iy], [W - 2 * T - ix, iy], [ix, d.sideLen - iy], [W - 2 * T - ix, d.sideLen - iy]])
      f.push({ kind: 'hole', tool: 'E025', depth: cut, c: [r2(x), r2(y)], r: 5, note: 'drain' });
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
    parts.push({ id: 'floor', name: 'Floor', qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
      notes: ['Sits between the sides on cleats, bottom flush. Screw down into the post plate from inside.'] });
  }

  // ---------- BACK: door (wall height) + fixed gable ----------
  {
    const o = rect(0, 0, W, p.Hw), f: Feature[] = [];
    f.push({ kind: 'pocket', tool: 'E016', depth: cut, poly: circlePoly(W / 2, p.Hw - 40, 9.75, 24), note: 'cam lock hole 19.5 (check the lock you buy)' });
    f.push({ kind: 'profile', tool: 'E019', depth: cut, poly: o, note: 'cut out' });
    parts.push({ id: 'back-door', name: 'Back door', qty: 1, thick: T, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
      notes: ['Hung on a stainless piano hinge on one side edge, cam lock at the top centre.', 'Plain back (set boardsOnBack later if wanted).'] });
    const g: Pt[] = [[0, 0], [W, 0], [W / 2, r2(d.rise)]];
    parts.push({ id: 'back-gable', name: 'Back gable', qty: 1, thick: T, outline: g, cnc: true, blank: 'own', size: bb(g),
      features: [{ kind: 'profile', tool: 'E019', depth: cut, poly: g, note: 'cut out' }],
      notes: ['Fixed, set in by T behind the door line; sits on the sides and the top rail, roof screwed down into it.'] });
  }

  // ---------- ROOF (2 identical) ----------
  {
    const Lw = d.roofWidth, Ls = r2(d.roofSlope), o = rect(0, 0, Lw, Ls), f: Feature[] = [], rT = p.roofT;
    if (p.roofStyle === 'corrugated') {
      const c = corrugation(p), R = TOOLS[p.corrTool].d / 2;
      // passes run down the slope (like the iron), off both ends into the blank margin
      const ya = -R - 1, yb = Ls + R + 1;
      for (const [x, dep] of c.passes(Lw)) f.push({ kind: 'pass', tool: p.corrTool, depth: dep, a: [x, r2(ya)], b: [x, r2(yb)], note: 'corrugation' });
    } else {
      const n = Math.floor(Lw / p.roofRib);
      const x0 = (Lw - (n - 1) * p.roofRib) / 2;
      for (let i = 0; i < n; i++) { const x = r2(x0 + i * p.roofRib); f.push({ kind: 'groove', tool: 'E017', depth: p.ribDepth, a: [x, 0], b: [x, Ls], note: 'longrun rib' }); }
    }
    f.push({ kind: 'profile', tool: 'E019', depth: r2(rT + 0.2), poly: o, note: 'cut out' });
    parts.push({ id: 'roof', name: 'Roof panel', qty: 2, thick: rT, outline: o, features: f, cnc: true, blank: 'own', size: bb(o),
      notes: ['x along the ridge, y up the slope (eave at y=0). Corrugations run down the slope and out at both ends like the real iron.', 'Ridge: the two panels meet at the inside face; cap the V with a bent zinc/alu flashing bedded in sealant.'] });
  }

  // ---------- SMALLS (one blank, onion skin) ----------
  {
    const skin = r2(T - p.onion);
    // porch frame: posts + beam with a pointed-arch opening, glued over the door
    const pw = p.doorW + 2 * (p.porchGap + p.porchPost), ph = p.porchH - p.base;
    const outer = rect(0, 0, pw, ph);
    const ox0 = p.porchPost, ox1 = pw - p.porchPost, springY = ph - p.porchBeam - 22, topY = ph - p.porchBeam;
    const arch: Pt[] = [[ox0, 0], [ox1, 0], [ox1, springY]];
    const halfW = (ox1 - ox0) / 2;
    for (let k = 1; k <= 8; k++) { // right half of a two-centred (gothic) arch
      const tt = k / 8; arch.push([r2(ox1 - halfW * (1 - Math.cos(tt * Math.PI / 2)) ), r2(springY + (topY - springY) * Math.sin(tt * Math.PI / 2))]);
    }
    for (let k = 7; k >= 0; k--) { const tt = k / 8; arch.push([r2(ox0 + halfW * (1 - Math.cos(tt * Math.PI / 2))), r2(springY + (topY - springY) * Math.sin(tt * Math.PI / 2))]); }
    parts.push({ id: 'porch', name: 'Porch frame', qty: 1, thick: T, outline: outer, cnc: true, blank: 'smalls', size: bb(outer),
      features: [{ kind: 'through', tool: 'E016', depth: skin, poly: arch, note: 'arch opening (onion skin)' }, { kind: 'profile', tool: 'E016', depth: skin, poly: outer, note: 'cut out (onion skin)' }],
      notes: ['Glued on the front over the door, bottom on the skirt line. Paint white like the photo.'] });
    // porch canopy: flat block over the beam
    const cw = pw + 16, cnp = rect(0, 0, cw, 12);
    parts.push({ id: 'canopy', name: 'Porch canopy', qty: 1, thick: T, outline: cnp, cnc: false, size: bb(cnp), features: [],
      notes: ['Table saw: strip T x 12 x ' + r2(cw) + ', top edge bevelled ~10 deg; glued on top of the porch beam, projecting T.'] });
    // window hoods
    const hw = p.winW + 2 * p.winFrame + 10, hood = rect(0, 0, hw, 8);
    parts.push({ id: 'hood', name: 'Window hood', qty: 2, thick: T, outline: hood, cnc: false, size: bb(hood), features: [],
      notes: ['Table saw: strip T x 8 x ' + r2(hw) + ', glued just above each window frame.'] });
    // window sills
    const sw = p.winW + 2 * p.winFrame + 8, sill = rect(0, 0, sw, 5);
    parts.push({ id: 'sill', name: 'Window sill', qty: 2, thick: 9, outline: sill, cnc: false, size: bb(sill), features: [],
      notes: ['Table saw: 9 x 5 x ' + r2(sw) + ' under each window.'] });
    // chimney: two layers laminated, bottom cut to the roof pitch
    if (p.chimney) {
      const cwid = p.chimneyW, t = Math.tan(rad(p.pitch)), up = p.chimneyUp;
      const ch: Pt[] = [[0, 0], [cwid, r2(cwid * t)], [cwid, r2(cwid * t + up)], [0, r2(cwid * t + up)]];
      parts.push({ id: 'chimney', name: 'Chimney layer', qty: 2, thick: T, outline: ch, cnc: true, blank: 'smalls', size: bb(ch),
        features: [{ kind: 'profile', tool: 'E016', depth: skin, poly: ch, note: 'cut out (onion skin), bottom at roof pitch' }],
        notes: ['Glue two layers face to face (36 thick), sit on the right roof slope ' + p.chimneyX + ' out from the ridge line.', 'Two 10mm dowel pots: drill by hand after glue-up, or add an E025 hole on the top layer.'] });
    }
    // cleats and rail (saw)
    parts.push({ id: 'cleat', name: 'Corner cleat', qty: 4, thick: 18, outline: rect(0, 0, 18, p.Hw - 2 * T), cnc: false, size: [18, r2(p.Hw - 2 * T)], features: [],
      notes: ['18 x 18 H3.2 pine, front inside corners (2) and under the floor edges (2, length ' + r2(W - 2 * T) + ').'] });
    parts.push({ id: 'facing', name: 'Corner facing', qty: 4, thick: p.facingT, outline: rect(0, 0, p.facing, p.Hw - p.base), cnc: false, size: [p.facing, r2(p.Hw - p.base)], features: [],
      notes: ['Front corners: one strip on the front face, one on the side face (covers the front panel edge), like the real facings over the board ends. Skirt band left clear.'] });
    parts.push({ id: 'rail', name: 'Back top rail', qty: 1, thick: T, outline: rect(0, 0, W - 2 * T, 40), cnc: false, size: [r2(W - 2 * T), 40], features: [],
      notes: ['Between the sides at the back, top flush with the side tops; the door shuts against it, the back gable sits on it.'] });
    parts.push({ id: 'plate', name: 'Post plate', qty: 1, thick: T, outline: rect(0, 0, 160, 160), cnc: false, size: [160, 160], features: [],
      notes: ['On top of a 100x100 post, top at ' + r2(d.postTop) + ' above ground, puts the slot centre at ' + p.slotHeightTarget + '.'] });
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
  const rows = parts.map((q) => `| ${q.name} | ${q.qty} | ${q.size[0]} x ${q.size[1]} x ${q.thick} | ${q.cnc ? (q.blank === 'smalls' ? 'CNC (smalls blank)' : 'CNC') : 'saw / hand'} |`);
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
