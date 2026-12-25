import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { next } from "../constants/next";
import { nowNotes } from "../constants/now";
import { notes } from "../lib/notes";
import { useHuman } from "../view/store";
import SectionHeading from "./SectionHeading";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const fmtOfferDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();

// The learning-log note is linked only once it is published (same rule the `now` command uses).
const learningLink = notes.some((n) => n.slug === nowNotes.learning) ? `/notes/${nowNotes.learning}` : null;

// Every line here is something already shown elsewhere on this site: the production skills list,
// the Status & Infra Monitor project, /incidents, and the learning log above.
const CHECKLIST = [
  { done: true, text: "CI/CD with GitHub Actions: this site + client apps" },
  { done: true, text: "Observability: Prometheus + Grafana, status monitor, incidents" },
  { done: true, text: "Datastores: MongoDB (production), Redis, Azure Blob Storage" },
  { done: true, text: "Linux servers, Nginx, Docker, PM2 in production" },
  { done: true, text: "Incident response: real postmortems", href: "/incidents" },
  { done: true, text: "Wrote a Kubernetes control loop simulator (scheduler, reconciler, rolling updates) \u2192 try `k9s`" },
  { done: false, text: "Kubernetes at production scale (learning)", href: learningLink },
  { done: false, text: "OpenTelemetry, SLOs and error budgets (learning)" },
];

const PASSED = CHECKLIST.filter((c) => c.done).length;

const PreDeployCheck = () => {
  const human = useHuman();
  return (
    <div className="predeploy">
      <p className="predeploy-cmd">$ ./pre-deploy-check.sh</p>
      {human && (
        <p className="predeploy-plain">
          Things the new job needs, and where I&apos;ve already done them. The unticked ones I&apos;m learning now.
        </p>
      )}
      <ul className="predeploy-list">
        {CHECKLIST.map((c, i) => (
          <li key={i}>
            <span className={c.done ? "predeploy-box predeploy-box--done" : "predeploy-box"}>{c.done ? "[x]" : "[ ]"}</span>{" "}
            {c.href ? <Link to={c.href}>{c.text}</Link> : c.text}
          </li>
        ))}
      </ul>
      <p className="predeploy-footer">
        {PASSED} passed, {CHECKLIST.length - PASSED} in progress. deploying anyway.
      </p>
    </div>
  );
};

const DeploymentPass = () => {
  const ref = useRef(null);
  const [stamped, setStamped] = useState(() => reduced());

  useEffect(() => {
    if (stamped) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStamped(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setStamped(true);
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section id="next" className="section">
      <SectionHeading command="$ kubectl get deployments --scheduled" title="Next" explain="next" />

      <div className="pass" ref={ref}>
        <div className="pass-main">
          <div className="pass-top">
            <span>DEPLOYMENT PASS</span>
            <span>AG-2027</span>
          </div>

          <div className="pass-rows">
            <div className="pass-row">
              <span className="pass-label">FROM</span>
              <span className="pass-value">IIT Guwahati &middot; ECE&apos;27</span>
            </div>
            <div className="pass-row">
              <span className="pass-label">TO</span>
              <span className="pass-value pass-dest">
                {next.website ? (
                  <a href={next.website} target="_blank" rel="noopener noreferrer">
                    {next.company}
                  </a>
                ) : (
                  next.company
                )}{" "}
                &middot; {next.team}
              </span>
            </div>
            <div className="pass-row">
              <span className="pass-label">ROLE</span>
              <span className="pass-value">{next.role}</span>
            </div>
            <div className="pass-row">
              <span className="pass-label">BASE</span>
              <span className="pass-value">{next.location}</span>
            </div>
            <div className="pass-row pass-row--split">
              <span className="pass-field">
                <span className="pass-label">DEPLOY</span>
                <span className="pass-value">{next.joining}</span>
              </span>
              <span className="pass-field pass-field--status">
                <span className="pass-label">STATUS</span>
                <span className="pass-value">{next.status}</span>
              </span>
            </div>
          </div>

          <div className={`pass-stamp${stamped ? " pass-stamp--in" : ""}`}>
            <p>OFFER ACCEPTED</p>
            <p>{fmtOfferDate(next.offerDate)}</p>
          </div>
        </div>

        <div className="pass-stub" aria-hidden="true">
          <span>AG-2027</span>
          <span>{next.status}</span>
          <span>GGN</span>
        </div>
      </div>

      <PreDeployCheck />
    </section>
  );
};

export default DeploymentPass;
