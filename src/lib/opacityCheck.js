// Dev-only guard against the content-surfaces-went-transparent regression: warns in the console
// if any sheet/card/device's computed background isn't fully opaque. Never runs in production.
const SURFACE_SELECTOR = ".section, .cs-card, .fs-window, .pass, .sheet-paper, .ds, .inc-term, .term-wrap, table";

export const checkOpaqueSurfaces = () => {
  document.querySelectorAll(SURFACE_SELECTOR).forEach((el) => {
    const bg = getComputedStyle(el).backgroundColor;
    const m = bg.match(/rgba?\(([^)]+)\)/);
    if (!m) return;
    const parts = m[1].split(",").map((s) => parseFloat(s));
    const alpha = parts.length === 4 ? parts[3] : 1;
    if (alpha < 1) {
      // eslint-disable-next-line no-console
      console.warn(`[opacity-check] "${el.className || el.tagName}" has a non-opaque background (alpha ${alpha}):`, el);
    }
  });
};
