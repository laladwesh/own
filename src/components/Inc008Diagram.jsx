// "inc-008-walkins": regular walk-in vs. open walk-in (via the "Placement Walkin" placeholder
// company). Printed ink schematic, plain SVG, no colour. Same house style as ConnectivityDiagram.jsx.

const INK = "currentColor";

const Arrow = ({ id }) => (
  <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M0 0L10 5L0 10z" fill={INK} />
  </marker>
);

const Box = ({ x, y, w, h, a, b, dashed, fs = 12.5 }) => (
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
    <text x={x + w / 2} y={b ? y + h / 2 - 3 : y + h / 2 + 5} textAnchor="middle" fontSize={fs} fontWeight="700" fill={INK}>
      {a}
    </text>
    {b && (
      <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
        {b}
      </text>
    )}
  </g>
);

const Line = ({ d, marker }) => <path d={d} fill="none" stroke={INK} strokeWidth="1.5" markerEnd={`url(#${marker})`} />;

const Label = ({ x, y, children }) => (
  <text x={x} y={y} fontSize="11" fill="var(--muted)">
    {children}
  </text>
);

const Wide = () => (
  <svg className="diag-svg diag-wide" viewBox="0 0 800 300" aria-hidden="true">
    <defs>
      <Arrow id="i8-w" />
    </defs>

    <Label x={10} y={16}>REGULAR WALK-IN</Label>
    <Box x={10} y={24} w={150} h={48} a="company" fs={13} />
    <Box x={200} y={24} w={150} h={48} a="its job form" fs={12} />
    <Box x={390} y={24} w={190} h={48} a="registered + took OA" fs={11.5} />
    <Box x={620} y={24} w={170} h={48} a="walk-in list" fs={12.5} />
    <Line d="M160 48 L198 48" marker="i8-w" />
    <Line d="M350 48 L388 48" marker="i8-w" />
    <Line d="M580 48 L618 48" marker="i8-w" />

    <line x1="10" x2="790" y1="96" y2="96" stroke="var(--border)" strokeWidth="1" />

    <Label x={10} y={116}>OPEN WALK-IN</Label>
    <Box x={10} y={124} w={190} h={52} a="Placement Walkin" b="placeholder company" fs={12} />
    <Box x={240} y={124} w={200} h={52} a="one job form" b="per company's open walk-in" fs={12} />
    <Box x={480} y={124} w={150} h={52} a="any student" b="registers" fs={12} />
    <Box x={670} y={124} w={120} h={52} a="walk-in list" fs={11.5} />
    <Line d="M200 150 L238 150" marker="i8-w" />
    <Line d="M440 150 L478 150" marker="i8-w" />
    <Line d="M630 150 L668 150" marker="i8-w" />

    <text x="400" y="210" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>
      total interviews scheduled grew by more than 38%, because of walk-ins
    </text>
  </svg>
);

const Narrow = () => (
  <svg className="diag-svg diag-narrow" viewBox="0 0 340 620" aria-hidden="true">
    <defs>
      <Arrow id="i8-n" />
    </defs>

    <Label x={20} y={16}>REGULAR WALK-IN</Label>
    <Box x={55} y={24} w={250} h={42} a="company" />
    <Line d="M180 66 L180 86" marker="i8-n" />
    <Box x={55} y={88} w={250} h={42} a="its job form" />
    <Line d="M180 130 L180 150" marker="i8-n" />
    <Box x={55} y={152} w={250} h={48} a="registered + took OA" fs={11.5} />
    <Line d="M180 200 L180 220" marker="i8-n" />
    <Box x={55} y={222} w={250} h={42} a="walk-in list" />

    <line x1="20" x2="320" y1="288" y2="288" stroke="var(--border)" strokeWidth="1" />

    <Label x={20} y={308}>OPEN WALK-IN</Label>
    <Box x={55} y={316} w={250} h={48} a="Placement Walkin" b="placeholder company" fs={12} />
    <Line d="M180 364 L180 384" marker="i8-n" />
    <Box x={55} y={386} w={250} h={48} a="one job form" b="per company's open walk-in" />
    <Line d="M180 434 L180 454" marker="i8-n" />
    <Box x={55} y={456} w={250} h={42} a="any student registers" fs={11.5} />
    <Line d="M180 498 L180 518" marker="i8-n" />
    <Box x={55} y={520} w={250} h={42} a="walk-in list" />

    <text x="180" y="580" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={INK}>
      total interviews scheduled
    </text>
    <text x="180" y="598" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={INK}>
      grew by more than 38%
    </text>
  </svg>
);

const Inc008Diagram = () => (
  <figure
    className="diagram diagram--wide"
    role="img"
    aria-label="Regular walk-in: company, its job form, students who registered and took the OA, walk-in list. Open walk-in: the Placement Walkin placeholder company, one job form per company's open walk-in, any student registers, walk-in list. The total number of interviews scheduled that season grew by more than 38%, because of walk-ins."
  >
    <Wide />
    <Narrow />
    <figcaption className="diag-notes">
      <span>same kind of fix as Ghost OA (INC-002): model the exception, ship it now</span>
    </figcaption>
  </figure>
);

export default Inc008Diagram;
