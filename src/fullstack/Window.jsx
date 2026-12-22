// Shared device chrome for the "full stack, literally" background: a dark window, same style as
// the small terminal devices used elsewhere on the site (title bar, 3 dots, mono title).
const Window = ({ title, footer, children, className = "", style }) => (
  <div className={`fs-window ${className}`} style={style}>
    <div className="fs-window-bar">
      <span className="fs-window-dot" />
      <span className="fs-window-dot" />
      <span className="fs-window-dot" />
      <span className="fs-window-title">{title}</span>
    </div>
    <div className="fs-window-body">{children}</div>
    {footer && <div className="fs-window-footer">{footer}</div>}
  </div>
);

export default Window;
