import { expect, test } from "vitest";
import { LARGE_MIN_HEIGHT, MID_MIN_HEIGHT, holdJump, holdTaxStrip, lowerHeight, reservedLowerHeight, sizeTierFor, tableSizes, type SizeTier } from "../tableSizes";

test("the phone layout is always the phone tier, whatever the height", () => {
  for (const h of [320, 568, 667, 812, 932, 1200]) expect(sizeTierFor("phone", h)).toBe("phone");
});

test("the landscape layout is always the landscape tier, whatever the height", () => {
  for (const h of [300, 330, 402, 440, 520]) expect(sizeTierFor("landscape", h)).toBe("landscape");
});

test("the landscape tier keeps a 44px key, a 48x68 hand and a lower row only as tall as the hand row", () => {
  const s = tableSizes("landscape");
  expect(s.tier).toBe("landscape");
  expect(s.desktop).toBe(false);
  expect(s.action.hPx).toBeGreaterThanOrEqual(44);
  expect(s.hand.cardH).toBe(68);
  expect(s.hand.cardHClass).toBe("h-[68px]");
  expect(s.hand.gutter.px).toBe(0);
  // 20 headroom + 68 card + 8 foot + 4 padding, whatever the status strip, jump band or tax say.
  for (const tall of [false, true]) for (const jump of [false, true]) expect(lowerHeight(s, { tall, jump })).toBe(100);
  expect(reservedLowerHeight(s, { controls: true, tall: false, jump: false })).toBe(100);
  expect(reservedLowerHeight(s, { controls: false, tall: false, jump: false })).toBeNull();
  // Your place, status and keys sit beside the hand: they must fit in that height (status 32 + keys 44).
  expect(s.status.hPx + s.action.hPx).toBeLessThanOrEqual(100);
  expect(s.keysCol).not.toBe("");
});

test("desktop picks compact, mid or large by window height", () => {
  expect(sizeTierFor("desktop", 576)).toBe("desktopSm"); // 1024x576
  expect(sizeTierFor("desktop", 600)).toBe("desktopSm"); // 1280x600
  expect(sizeTierFor("desktop", 625)).toBe("desktopSm"); // 1366x768 laptop page height
  expect(sizeTierFor("desktop", 700)).toBe("desktopSm");
  expect(sizeTierFor("desktop", MID_MIN_HEIGHT - 1)).toBe("desktopSm");
  expect(sizeTierFor("desktop", MID_MIN_HEIGHT)).toBe("desktop");
  expect(sizeTierFor("desktop", 768)).toBe("desktop");
  expect(sizeTierFor("desktop", LARGE_MIN_HEIGHT - 1)).toBe("desktop");
  expect(sizeTierFor("desktop", LARGE_MIN_HEIGHT)).toBe("desktopLg");
  expect(sizeTierFor("desktop", 1080)).toBe("desktopLg");
  expect(MID_MIN_HEIGHT).toBeLessThan(LARGE_MIN_HEIGHT);
  expect(MID_MIN_HEIGHT).toBe(768);
  expect(LARGE_MIN_HEIGHT).toBe(820);
});

test("the reserved lower height does not depend on the hand: only on being seated and in", () => {
  const tiers: SizeTier[] = ["phone", "landscape", "desktopSm", "desktop", "desktopLg"];
  for (const t of tiers) {
    const s = tableSizes(t);
    for (const tall of [false, true]) {
      for (const jump of [false, true]) {
        expect(reservedLowerHeight(s, { controls: true, tall, jump })).toBe(lowerHeight(s, { tall, jump }));
      }
    }
    expect(reservedLowerHeight(s, { controls: false, tall: false, jump: false })).toBeNull();
  }
});

test("phone reservation is 217, 229, 245 and 257 for every hand size", () => {
  const s = tableSizes("phone");
  expect(reservedLowerHeight(s, { controls: true, tall: false, jump: false })).toBe(217);
  expect(reservedLowerHeight(s, { controls: true, tall: true, jump: false })).toBe(229);
  expect(reservedLowerHeight(s, { controls: true, tall: false, jump: true })).toBe(245);
  expect(reservedLowerHeight(s, { controls: true, tall: true, jump: true })).toBe(257);
});

test("the jump band is held once a 16+ hand showed it, until the next deal", () => {
  expect(holdJump(false, { showJump: true, swapPhase: false })).toBe(true);
  expect(holdJump(true, { showJump: false, swapPhase: false })).toBe(true);
  expect(holdJump(false, { showJump: false, swapPhase: false })).toBe(false);
  expect(holdJump(true, { showJump: false, swapPhase: true })).toBe(false);
});

test("the tall status strip stays after the stupid tax until the round finishes", () => {
  expect(holdTaxStrip(false, { tax: true, phase: "stupidTax" })).toBe(true);
  expect(holdTaxStrip(true, { tax: false, phase: "swap" })).toBe(true);
  expect(holdTaxStrip(true, { tax: false, phase: "turn" })).toBe(true);
  expect(holdTaxStrip(true, { tax: false, phase: "finished" })).toBe(false);
  expect(holdTaxStrip(false, { tax: false, phase: "turn" })).toBe(false);
});

test("phone numbers are the ones the table always had", () => {
  const s = tableSizes("phone");
  expect(s.hand).toMatchObject({ size: "hand", cardW: 64, cardH: 90, minVisible: 44 })
  expect(s.hand.gutter.px).toBe(0);
  expect(s.avatar.px).toBe(52);
  expect(s.myAvatar.px).toBe(52);
  expect(s.oppCard).toBe("xs");
  expect(s.mineCard).toBe("sm");
  expect(s.mineCardFromTable).toBe("md");
  expect(s.jump.bandPx).toBe(28);
  expect(s.status).toMatchObject({ hPx: 32, hTallPx: 44 });
  expect(s.action.hPx).toBe(44);
  expect(s.popup.width).toBe("w-[min(100%,244px)]");
});

test("the lower part's height on the phone is 217, 229, 245 and 257", () => {
  const s = tableSizes("phone");
  expect(lowerHeight(s, { tall: false, jump: false })).toBe(217);
  expect(lowerHeight(s, { tall: true, jump: false })).toBe(229);
  expect(lowerHeight(s, { tall: false, jump: true })).toBe(245);
  expect(lowerHeight(s, { tall: true, jump: true })).toBe(257);
});

test("desktop tiers grow step by step, and the lower part grows with the cards", () => {
  const p = tableSizes("phone");
  const m = tableSizes("desktop");
  const l = tableSizes("desktopLg");
  expect(m.hand.cardW).toBeGreaterThan(p.hand.cardW);
  expect(l.hand.cardW).toBe(84);
  expect(l.hand.minVisible).toBe(52);
  expect(l.avatar.px).toBe(72);
  expect(l.myAvatar.px).toBe(80);
  expect(m.avatar.px).toBeLessThan(l.avatar.px);
  expect(lowerHeight(m, { tall: false, jump: false })).toBeGreaterThan(217);
  expect(lowerHeight(l, { tall: false, jump: false })).toBe(253);
  expect(lowerHeight(l, { tall: true, jump: true })).toBe(297);
  // Buttons stay tappable.
  for (const s of [m, l]) expect(s.action.hPx).toBeGreaterThanOrEqual(44);
});

test("each tier's hand card height class matches its number", () => {
  for (const t of ["phone", "landscape", "desktop", "desktopLg"] as const) {
    const s = tableSizes(t);
    expect(s.hand.cardHClass).toBe(`h-[${s.hand.cardH}px]`);
  }
});

test("the whole phone size map is frozen: any change to a phone string or number fails here", () => {
  expect(tableSizes("phone")).toMatchSnapshot();
});

test("the compact desktop tier is the phone's sizes with the desktop hand controls", () => {
  const sm = tableSizes("desktopSm");
  const p = tableSizes("phone");
  expect(sm.desktop).toBe(true);
  expect({ ...sm, tier: p.tier, desktop: p.desktop, hand: p.hand, turnStamp: p.turnStamp, jokerHandMine: p.jokerHandMine }).toEqual(p);
  // Desktop places your "Will eat shit" stamp left of the avatar, so the hand keeps the steeper angle above it.
  expect(sm.jokerHandMine).toBe("bottomLeft");
  expect(sm.hand.cardW).toBe(64);
  expect(sm.hand.gutter.px).toBe(54);
});

test("the gutter classes agree with the one gutter width", () => {
  for (const t of ["phone", "desktopSm", "desktop", "desktopLg"] as SizeTier[]) {
    const g = tableSizes(t).hand.gutter;
    if (g.px === 0) {
      expect([g.margin, g.fadeL, g.fadeR, g.moreRight, g.track]).toEqual(["", "left-0", "right-0", "right-2", "left-3 right-3"]);
    } else {
      expect(g.margin).toBe(`mx-[${g.px}px]`);
      expect(g.fadeL).toBe(`left-[${g.px}px]`);
      expect(g.fadeR).toBe(`right-[${g.px}px]`);
      expect(g.moreRight).toBe(`right-[${g.px + 4}px]`);
      expect(g.track).toBe(`left-[${g.px + 12}px] right-[${g.px + 12}px]`);
    }
  }
});

test("the slap wait line keeps its 18px on the phone", () => {
  expect(tableSizes("phone").popup.wait).toBe("text-[18px]");
});

test("tiers that tile by height keep each hand card height class in step", () => {
  for (const t of ["phone", "desktopSm", "desktop", "desktopLg"] as SizeTier[]) {
    const s = tableSizes(t);
    expect(s.hand.cardHClass).toBe(`h-[${s.hand.cardH}px]`);
  }
});
