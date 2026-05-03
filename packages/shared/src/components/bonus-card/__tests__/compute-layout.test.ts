import { describe, expect, it } from 'vitest';
import { computeStampLayout } from '../compute-layout';

describe('computeStampLayout', () => {
  it('respects an explicit shape', () => {
    expect(computeStampLayout(6, 'circle').resolvedShape).toBe('circle');
    expect(computeStampLayout(6, 'pill').resolvedShape).toBe('pill');
    expect(computeStampLayout(12, 'circle').resolvedShape).toBe('circle');
  });

  it('auto-resolves to circle when target <= 8 and pill above', () => {
    expect(computeStampLayout(5, 'auto').resolvedShape).toBe('circle');
    expect(computeStampLayout(8, 'auto').resolvedShape).toBe('circle');
    expect(computeStampLayout(9, 'auto').resolvedShape).toBe('pill');
    expect(computeStampLayout(12, 'auto').resolvedShape).toBe('pill');
  });

  it('produces equal width and height for circles', () => {
    const { stampHeight, stampWidth } = computeStampLayout(6, 'circle');
    expect(stampWidth).toBe(stampHeight);
  });

  it('produces wider-than-tall stamps for pills', () => {
    const { stampHeight, stampWidth } = computeStampLayout(10, 'pill');
    expect(stampWidth).toBeGreaterThan(stampHeight);
  });

  it('shrinks the stamp size as target grows', () => {
    const small = computeStampLayout(5, 'circle').stampHeight;
    const medium = computeStampLayout(8, 'circle').stampHeight;
    const large = computeStampLayout(11, 'circle').stampHeight;
    expect(small).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(large);
  });

  it('scales icon size proportionally to stamp size', () => {
    const { stampHeight, iconSize } = computeStampLayout(6, 'circle');
    expect(iconSize).toBe(Math.round(stampHeight * 0.5));
  });

  it('tightens the gap for dense rows', () => {
    expect(computeStampLayout(11, 'auto').gap).toBeLessThan(
      computeStampLayout(5, 'auto').gap,
    );
  });
});
