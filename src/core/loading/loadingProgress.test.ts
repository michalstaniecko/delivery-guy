import { describe, expect, it } from 'vitest';
import { LoadingProgress } from './loadingProgress';

describe('LoadingProgress', () => {
  it('starts empty and ends full', () => {
    const progress = new LoadingProgress();
    expect(progress.value).toBe(0);
    progress.add('map', 1);
    expect(progress.value).toBe(0);
    progress.advance('map', 1);
    expect(progress.value).toBe(1);
  });

  it('counts a heavy file for more than a light one, also when only a part has arrived', () => {
    const progress = new LoadingProgress();
    progress.add('sheet', 9);
    progress.add('sound', 1);
    progress.advance('sound', 1);
    expect(progress.value).toBeCloseTo(0.1);
    progress.advance('sheet', 0.5);
    expect(progress.value).toBeCloseTo(0.55);
  });

  it('does not go back when more files are added or a download starts again', () => {
    const progress = new LoadingProgress();
    progress.add('catalogue', 1);
    progress.add('sheet', 1);
    progress.advance('catalogue', 1);
    progress.add('image', 2);
    expect(progress.value).toBeCloseTo(0.25);
    progress.advance('sheet', 0.8);
    expect(progress.value).toBeCloseTo(0.45);
    progress.advance('sheet', 0);
    expect(progress.value).toBeCloseTo(0.45);
  });

  it('ignores files it was not told about', () => {
    const progress = new LoadingProgress();
    progress.advance('unknown', 1);
    expect(progress.value).toBe(0);
  });
});
