import sectionCode from "virtual:section-code";
import TraceWindow from "./TraceWindow";
import XxdWindow from "./XxdWindow";
import EditorWindow from "./EditorWindow";
import PencilNote from "../components/PencilNote";

// The three full-width bands between major sections (see index.css's .fs-band rules): real
// device windows filling the empty horizontal space, never under text.
export const TopBand = () => (
  <div className="fs-band fs-band--top" aria-hidden="true">
    <PencilNote id="trace" />
    <TraceWindow className="fs-band-window fs-band-window--wide" />
  </div>
);

export const MidBand = () => (
  <div className="fs-band fs-band--mid" aria-hidden="true">
    <PencilNote id="sectionCode" />
    <EditorWindow
      path={sectionCode.deployments.path}
      lines={sectionCode.deployments.lines}
      maxLines={10}
      className="fs-band-window"
    />
    <EditorWindow
      path={sectionCode.caseStudies.path}
      lines={sectionCode.caseStudies.lines}
      maxLines={10}
      className="fs-band-window fs-band-window--mobile-hide"
    />
  </div>
);

export const BottomBand = () => (
  <div className="fs-band fs-band--bottom" aria-hidden="true">
    <PencilNote id="hexdump" />
    <XxdWindow compact className="fs-band-window" />
    <EditorWindow
      path={sectionCode.contact.path}
      lines={sectionCode.contact.lines}
      maxLines={8}
      className="fs-band-window fs-band-window--small fs-band-window--mobile-hide"
    />
  </div>
);
