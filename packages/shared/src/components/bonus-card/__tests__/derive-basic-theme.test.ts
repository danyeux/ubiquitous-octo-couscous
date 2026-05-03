import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIMARY_COLOR, deriveBasicTheme } from '../derive-basic-theme';

describe('deriveBasicTheme', () => {
  it('keeps the card body light by leaving card_bg_color null', () => {
    const t = deriveBasicTheme('#1F2937', '#E5E7EB');
    expect(t.card_bg_color).toBeNull();
  });

  it('uses the primary color for filled stamps and the complete border', () => {
    const t = deriveBasicTheme('#16A34A', '#E5E7EB');
    expect(t.filled_stamp_bg).toBe('#16A34A');
    expect(t.complete_border_color).toBe('#16A34A');
  });

  it('picks a light filled stamp foreground for dark primaries', () => {
    expect(deriveBasicTheme('#000000').filled_stamp_color).toBe('#ffffff');
    expect(deriveBasicTheme('#1F2937').filled_stamp_color).toBe('#ffffff');
  });

  it('picks a dark filled stamp foreground for light primaries', () => {
    expect(deriveBasicTheme('#FFFFFF').filled_stamp_color).toBe('#000000');
  });

  it('passes through the secondary color as the empty stamp ring', () => {
    expect(deriveBasicTheme('#16A34A', '#FAE8FF').empty_stamp_bg).toBe('#FAE8FF');
  });

  it('falls back to a light tint of the primary when no secondary is provided', () => {
    const t = deriveBasicTheme('#16A34A');
    expect(t.empty_stamp_bg).not.toBe(t.filled_stamp_bg);
    expect(t.empty_stamp_bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('uses the default primary when none is supplied', () => {
    const t = deriveBasicTheme();
    expect(t.filled_stamp_bg).toBe(DEFAULT_PRIMARY_COLOR);
  });
});
