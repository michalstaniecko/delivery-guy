import { describe, expect, it } from 'vitest';
import { rectContains, rectsOverlap } from '../screenRect';
import { layoutHud, layoutMatchHud } from './hudLayout';

const pads = { left: { width: 180, height: 110 }, right: { width: 190, height: 160 } };

describe('layoutHud', () => {
  it('uses the whole window without touch buttons', () => {
    expect(layoutHud({ width: 1280, height: 720 }, undefined)).toEqual({
      objective: { x: 640, bottom: 704, maxWidth: 798 },
      clock: { right: 1264, top: 16 },
      warningTop: 16,
      badges: { x: 48, y: 145, width: 1184, height: 475 },
      badgeScale: 1,
      hasBadgeArrows: true,
      minimap: { x: 16, y: 495, width: 209, height: 209 },
    });
  });

  it.each([
    { width: 1920, height: 1080 },
    { width: 820, height: 560 },
    { width: 640, height: 360 },
  ])('keeps the objective beside the minimap in a window of %o', (window) => {
    const { objective, minimap } = layoutHud(window, undefined);
    const left = objective.x - objective.maxWidth / 2;
    expect(left).toBeGreaterThan(minimap!.x + minimap!.width);
    expect(left + objective.maxWidth).toBeLessThan(window.width);
  });

  it('has no minimap on a touch screen', () => {
    expect(layoutHud({ width: 390, height: 664 }, pads).minimap).toBeUndefined();
  });

  it.each([
    ['upright', { width: 390, height: 664 }],
    ['sideways', { width: 750, height: 342 }],
  ])('keeps the objective and the badges off the buttons of a phone held %s', (_how, phone) => {
    const { objective, badges } = layoutHud(phone, pads);
    const line = {
      x: objective.x - objective.maxWidth / 2,
      y: objective.bottom - 40,
      width: objective.maxWidth,
      height: 40,
    };
    const buttons = [
      { x: 0, y: phone.height - pads.left.height, ...pads.left },
      { x: phone.width - pads.right.width, y: phone.height - pads.right.height, ...pads.right },
    ];
    for (const button of buttons) {
      expect(rectsOverlap(line, button)).toBe(false);
      expect(rectsOverlap(badges, button)).toBe(false);
    }
    expect(rectsOverlap(line, badges)).toBe(false);
    expect(badges.height).toBeGreaterThan(150);
  });

  it.each([
    ['upright', { width: 402, height: 874 }, { top: 62, right: 0, bottom: 34, left: 0 }],
    ['sideways', { width: 874, height: 402 }, { top: 0, right: 62, bottom: 21, left: 62 }],
  ])('stays clear of the camera of a phone held %s', (_how, phone, safeArea) => {
    const { clock, warningTop, badges, objective } = layoutHud(phone, pads, safeArea);
    expect(clock.right).toBeLessThan(phone.width - safeArea.right);
    for (const top of [clock.top, warningTop, badges.y]) expect(top).toBeGreaterThan(safeArea.top);
    expect(objective.bottom).toBeLessThan(phone.height - safeArea.bottom);
  });

  it('leaves the badges more room below the smaller corners of a phone', () => {
    const phone = { width: 390, height: 664 };
    expect(layoutHud(phone, pads).badges.y).toBeLessThan(layoutHud(phone, undefined).badges.y);
  });

  it.each([
    ['the gap between the buttons of a phone held upright', { width: 390, height: 664 }, true],
    ['the road between the buttons of a phone held sideways', { width: 750, height: 342 }, false],
  ])('knows whether targets are hidden in %s', (_where, phone, isHidden) => {
    const { covers } = layoutHud(phone, pads).edge!;
    const isCovered = (x: number, y: number) => covers.some((rect) => rectContains(rect, x, y));
    expect(isCovered(pads.left.width + 10, phone.height - 50)).toBe(isHidden);
    expect(isCovered(50, phone.height - 50)).toBe(true);
    expect(isCovered(phone.width / 2, phone.height / 3)).toBe(false);
  });

  it('never turns the area for badges inside out', () => {
    const { badges } = layoutHud({ width: 60, height: 60 }, pads);
    expect(Math.min(badges.width, badges.height)).toBeGreaterThan(0);
  });
});

describe('layoutMatchHud', () => {
  const noInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  const corner = { width: 80, height: 85 };

  it.each([
    ['upright', { width: 390, height: 664 }],
    ['sideways', { width: 750, height: 342 }],
  ])('leaves room for the tickets on a phone held %s', (_how, phone) => {
    const before = layoutHud(phone, pads).badges;
    const { badges } = layoutMatchHud(phone, pads, noInsets, corner);
    expect(badges.y).toBeGreaterThan(before.y);
    expect(badges.y + badges.height).toBe(before.y + before.height);
    expect(badges.height).toBeGreaterThan(150);
  });

  it.each([
    { width: 1280, height: 720 },
    { width: 640, height: 360 },
  ])('changes nothing where the tickets fit between the corners: %o', (window) => {
    expect(layoutMatchHud(window, undefined, noInsets, corner)).toEqual(
      layoutHud(window, undefined),
    );
  });

  it('keeps the marks inside the safe area, and names off the corners and the buttons', () => {
    const phone = { width: 402, height: 874 };
    const insets = { top: 62, right: 0, bottom: 34, left: 0 };
    const { frame, obstacles } = layoutMatchHud(phone, pads, insets, corner).edge!;
    expect(frame).toEqual({ x: 8, y: 70, width: 386, height: 762 });
    const isTaken = (x: number, y: number) => obstacles.some((rect) => rectContains(rect, x, y));
    expect(isTaken(40, 90)).toBe(true);
    expect(isTaken(380, 90)).toBe(true);
    expect(isTaken(380, 750)).toBe(true);
    expect(isTaken(200, 90)).toBe(false);
    expect(isTaken(380, 400)).toBe(false);
    expect(isTaken(380, 820)).toBe(false);
  });
});
