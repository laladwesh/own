// Builds a request-trace waterfall from this visitor's own Navigation Timing + Resource Timing
// entries — real numbers from this page load, never faked. Shared by the background's trace
// layer and the `trace` terminal command.
const seg = (spans, name, start, end, kind) => {
  if (typeof start === "number" && typeof end === "number" && end > start) spans.push({ name, start, duration: end - start, kind });
};

const apiLabel = (url) => {
  const path = url.split("/api/")[1]?.split("?")[0] ?? "api";
  return `/api/${path}`;
};

const isBundle = (r) => /\.(js|css)(\?|$)/.test(r.name) && (r.initiatorType === "script" || r.initiatorType === "link");

export const buildTrace = () => {
  if (typeof performance === "undefined" || !performance.getEntriesByType) return null;
  const [nav] = performance.getEntriesByType("navigation");
  if (!nav) return null;

  const spans = [];
  seg(spans, "dns", nav.domainLookupStart, nav.domainLookupEnd, "net");
  seg(spans, "tcp connect", nav.connectStart, nav.secureConnectionStart || nav.connectEnd, "net");
  if (nav.secureConnectionStart) seg(spans, "tls", nav.secureConnectionStart, nav.connectEnd, "net");
  seg(spans, "request → first byte (nginx → pm2)", nav.requestStart, nav.responseStart, "net");
  seg(spans, "download", nav.responseStart, nav.responseEnd, "net");
  seg(spans, "dom parse", nav.responseEnd, nav.domInteractive, "net");
  seg(spans, "DOMContentLoaded", nav.domInteractive, nav.domContentLoadedEventEnd, "net");
  seg(spans, "load", nav.domContentLoadedEventEnd, nav.loadEventEnd, "net");

  for (const r of performance.getEntriesByType("resource")) {
    if (r.name.includes("/api/")) seg(spans, apiLabel(r.name), r.startTime, r.responseEnd, "api");
    else if (isBundle(r)) seg(spans, r.name.split("/").pop().split("?")[0], r.startTime, r.responseEnd, "net");
    else if (r.initiatorType === "css" || /\.(woff2?|ttf)(\?|$)/.test(r.name)) seg(spans, "font/style", r.startTime, r.responseEnd, "net");
  }

  spans.sort((a, b) => a.start - b.start);
  const total = Math.round(nav.loadEventEnd || nav.duration || 0);
  return { spans, total };
};
