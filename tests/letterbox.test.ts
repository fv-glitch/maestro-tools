import { describe, it, expect } from 'vitest';
import { DEFAULTS, buildParts, toolCheck, toDxf, depthMap } from '../src/ops/letterbox';

describe('letterbox', () => {
  it('defaults build with no warnings and every depth within the tool cut length', () => {
    const { parts, d } = buildParts(DEFAULTS);
    expect(d.warnings).toEqual([]);
    expect(toolCheck(parts)).toEqual([]);
    expect(parts.find((p) => p.id === 'front')!.features.at(-1)!.kind).toBe('profile');   // cut out last
  });
  it('board passes never go deeper than the lap and stop under the board above', () => {
    const { parts } = buildParts(DEFAULTS);
    for (const f of parts.find((p) => p.id === 'front')!.features) if (f.kind === 'pass') expect(f.depth).toBeLessThanOrEqual(DEFAULTS.lap);
  });
  it('sizes follow the parameters', () => {
    const { parts } = buildParts({ ...DEFAULTS, W: 500, D: 360 });
    expect(parts.find((p) => p.id === 'floor')!.size).toEqual([464, 324]);
    expect(toDxf(parts[0])).toContain('THROUGH_E019_Z-18p2');
    expect(depthMap(parts[0], 4).z.some(Number.isNaN)).toBe(true);
  });
});

describe('corrugated roof', () => {
  it('E010 reaches the trough at the default 12 pitch x 2.5 deep and never cuts past it', () => {
    const { parts, d } = buildParts(DEFAULTS);
    expect(d.warnings).toEqual([]);
    const passes = parts.find((p) => p.id === 'roof')!.features.filter((f) => f.kind === 'pass');
    expect(passes.length).toBeGreaterThan(300);
    expect(Math.max(...passes.map((f) => f.depth))).toBeCloseTo(2.5, 2);
    expect(passes.every((f) => f.tool === 'E010')).toBe(true);
  });
  it('warns when the ball is too big for the trough', () => {
    expect(buildParts({ ...DEFAULTS, corrPitch: 8, corrDepth: 2.5 }).d.warnings.join()).toMatch(/shallow/);
  });
});
