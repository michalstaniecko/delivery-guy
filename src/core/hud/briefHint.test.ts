import { describe, expect, it } from 'vitest';
import { BriefHint } from './briefHint';

describe('BriefHint', () => {
  it('hides a hint that has been shown for a while', () => {
    const brief = new BriefHint();
    expect(brief.show('Jedź', 1)).toBe('Jedź');
    expect(brief.show('Jedź', 3)).toBe('Jedź');
    expect(brief.show('Jedź', 1)).toBeUndefined();
    expect(brief.show('Jedź', 1)).toBeUndefined();
  });

  it('shows a new hint at once, and an old one again after it', () => {
    const brief = new BriefHint();
    brief.show('Jedź', 0);
    expect(brief.show('Jedź', 10)).toBeUndefined();
    expect(brief.show('Wróć', 0)).toBe('Wróć');
    expect(brief.show('Jedź', 0)).toBe('Jedź');
  });

  it('shows the same hint again once it was told to forget', () => {
    const brief = new BriefHint();
    brief.show('Jedź', 0);
    brief.show('Jedź', 10);
    brief.forget();
    expect(brief.show('Jedź', 1)).toBe('Jedź');
  });

  it('does not repeat a hint after a break without any', () => {
    const brief = new BriefHint();
    brief.show('Jedź', 0);
    brief.show('Jedź', 10);
    expect(brief.show(undefined, 1)).toBeUndefined();
    expect(brief.show('Jedź', 0)).toBeUndefined();
  });
});
