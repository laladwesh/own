// "inc-007-before-after": the offer-approval webhook, before and after the retry was added.
// Printed ink schematic, plain SVG, no colour. Same house style as ConnectivityDiagram.jsx.

const INK = "currentColor";

const Arrow = ({ id }) => (
  <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M0 0L10 5L0 10z" fill={INK} />
  </marker>
);

const Box = ({ x, y, w, h, a, b, dashed }) => (
  <g>
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      fill="var(--bg)"
      stroke={INK}
      strokeWidth={dashed ? 1 : 1.5}
      strokeDasharray={dashed ? "5 4" : undefined}
    />
    <text x={x + w / 2} y={b ? y + h / 2 - 3 : y + h / 2 + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>
      {a}
    </text>
    {b && (
      <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
        {b}
      </text>
    )}
  </g>
);

const Line = ({ d, marker, dashed }) => (
  <path d={d} fill="none" stroke={INK} strokeWidth="1.5" strokeDasharray={dashed ? "5 4" : undefined} markerEnd={marker ? `url(#${marker})` : undefined} />
);

// A circled cross marks the branch where things break.
const Cross = ({ x, y }) => (
  <g>
    <circle cx={x} cy={y} r="11" fill="var(--bg)" stroke={INK} strokeWidth="1.5" />
    <path d={`M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}`} stroke={INK} strokeWidth="1.8" />
  </g>
);

// A circled check marks the branch that now holds.
const Check = ({ x, y }) => (
  <g>
    <circle cx={x} cy={y} r="11" fill="var(--bg)" stroke={INK} strokeWidth="1.5" />
    <path d={`M${x - 5} ${y} L${x - 1.5} ${y + 4.5} L${x + 5.5} ${y - 5}`} fill="none" stroke={INK} strokeWidth="1.8" />
  </g>
);

const Label = ({ x, y, children }) => (
  <text x={x} y={y} fontSize="11" fill="var(--muted)">
    {children}
  </text>
);

const Wide = () => (
  <svg className="diag-svg diag-wide" viewBox="0 0 800 300" aria-hidden="true">
    <defs>
      <Arrow id="i7-w" />
    </defs>

    <Label x={10} y={16}>BEFORE</Label>
    <Box x={10} y={24} w={170} h={50} a="approve offer" />
    <Box x={260} y={24} w={190} h={50} a="email" b="own try/catch, never blocks" />
    <Line d="M180 49 L258 49" marker="i7-w" />
    <Box x={260} y={96} w={190} h={50} a="webhook: block on portal" b="one attempt" />
    <Line d="M180 60 L180 121 L258 121" marker="i7-w" />
    <Cross x={495} y={121} />
    <Line d="M450 121 L483 121" />
    <Line d="M507 121 L600 121" dashed marker="i7-w" />
    <Box x={600} y={96} w={190} h={50} dashed a="lost, no retry" b="only a log warning" />

    <line x1="10" x2="790" y1="178" y2="178" stroke="var(--border)" strokeWidth="1" />

    <Label x={10} y={198}>AFTER</Label>
    <Box x={10} y={206} w={170} h={50} a="approve offer" />
    <Box x={260} y={206} w={190} h={50} dashed a="email" b="already isolated, never blocking" />
    <Line d="M180 231 L258 231" dashed marker="i7-w" />
    <Box x={260} y={206} w={0} h={0} />
    <Box x={260} y={262} w={0} h={0} />
    <Box x={400} y={206} w={0} h={0} />
  </svg>
);

const Wide2 = () => (
  <svg className="diag-svg diag-wide" viewBox="0 0 800 300" aria-hidden="true">
    <defs>
      <Arrow id="i7-w2" />
    </defs>

    <Label x={10} y={16}>BEFORE</Label>
    <Box x={10} y={34} w={160} h={48} a="approve offer" />
    <Line d="M170 58 L198 58" marker="i7-w2" />
    <Box x={200} y={34} w={180} h={48} a="email" b="own try/catch, never blocks" />
    <Line d="M170 58 L190 58 L190 130 L198 130" marker="i7-w2" />
    <Box x={200} y={106} w={180} h={48} a="webhook: block on portal" b="one attempt" />
    <Line d="M380 130 L410 130" />
    <Cross x={425} y={130} />
    <Line d="M440 130 L470 130" dashed marker="i7-w2" />
    <Box x={470} y={106} w={210} h={48} dashed a="lost, no retry" b="only a log warning" />
    <text x="390" y="190" fontSize="11" fill="var(--muted)">
      student blocked in D-Day, still active on the placement portal
    </text>

    <line x1="10" x2="790" y1="214" y2="214" stroke="var(--border)" strokeWidth="1" />

    <Label x={10} y={234}>AFTER</Label>
    <Box x={10} y={252} w={160} h={44} a="approve offer" />
    <Line d="M170 274 L198 274" dashed marker="i7-w2" />
    <Box x={200} y={252} w={180} h={44} dashed a="email" b="already isolated" />
    <Line d="M170 274 L190 274" />
  </svg>
);

const Narrow = () => (
  <svg className="diag-svg diag-narrow" viewBox="0 0 340 640" aria-hidden="true">
    <defs>
      <Arrow id="i7-n" />
    </defs>

    <Label x={20} y={16}>BEFORE</Label>
    <Box x={55} y={24} w={250} h={44} a="approve offer" />
    <Line d="M180 68 L180 90" marker="i7-n" />
    <Box x={55} y={92} w={250} h={48} a="webhook: block on portal" b="one attempt" />
    <Line d="M180 140 L180 162" />
    <Cross x={180} y={175} />
    <Line d="M180 188 L180 206" dashed marker="i7-n" />
    <Box x={55} y={208} w={250} h={56} dashed a="lost, no retry" b="only a log warning" />
    <text x="180" y="282" textAnchor="middle" fontSize="10.5" fill="var(--muted)">
      blocked in D-Day, still active on the portal
    </text>

    <Line d="M180 68 L240 68 L240 300 L180 300" dashed marker="i7-n" />
    <Box x={55} y={302} w={250} h={44} dashed a="email" b="own try/catch, never blocks" />

    <line x1="20" x2="320" y1="364" y2="364" stroke="var(--border)" strokeWidth="1" />

    <Label x={20} y={384}>AFTER</Label>
    <Box x={55} y={392} w={250} h={44} a="approve offer" />
    <Line d="M180 436 L180 458" marker="i7-n" />
    <Box x={55} y={460} w={250} h={48} a="webhook: block on portal" b="retries on failure" />
    <Check x={305} y={484} />
    <Line d="M180 436 L240 436 L240 540 L180 540" dashed marker="i7-n" />
    <Box x={55} y={542} w={250} h={44} dashed a="email" b="already isolated" />
  </svg>
);

const Inc007Diagram = () => (
  <figure
    className="diagram diagram--wide"
    role="img"
    aria-label="Before: approving an offer fired a webhook to block the student on the placement portal with only one attempt; under load some of those calls failed and were silently lost, logged only as a warning, leaving the student blocked in D-Day but still active on the placement portal. The confirmation email ran separately in its own try/catch and was never able to block the sync. After: the same webhook now retries on failure, and the email remains isolated as before."
  >
    <Wide2 />
    <Narrow />
    <figcaption className="diag-notes">
      <span>fixed by hand in the control room, then a retry so it can't happen silently again</span>
    </figcaption>
  </figure>
);

export default Inc007Diagram;
