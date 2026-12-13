import { Link } from "react-router-dom";
import Scanner from "../components/Scanner.jsx";
import ConditionGrid from "../components/ConditionGrid.jsx";

const STEPS = [
  { label: "Upload photo", icon: "M4 8h3l2-3h6l2 3h3v11H4V8Zm8 8.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" },
  { label: "Skin check", icon: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16" },
  { label: "Get your routine", icon: "M6 3h12v18H6V3Zm3 5 1.5 1.5L14 6M9 14h6M9 17h6" },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Healthy skin starts with one photo</h1>
          <p className="lead">Check your skin and care for it better</p>
          <div className="hero-actions">
            <Link className="btn" to="/scan">Upload photo</Link>
            <Link className="link" to="/#how-it-works">How it works</Link>
          </div>
        </div>
        <Scanner />
      </section>

      <section className="band" id="conditions" aria-labelledby="conditions-title">
        <div className="band-inner">
          <ConditionGrid>
            <h2 id="conditions-title" className="count-title">
              <span className="count">7</span>
              <span>conditions<br />Dermi detects</span>
            </h2>
          </ConditionGrid>
        </div>
      </section>

      <section className="steps-wrap" id="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.label}>
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.icon} /></svg>
              <h3>{s.label}</h3>
            </li>
          ))}
        </ol>
        <Link className="btn" to="/scan">Scan your skin</Link>
      </section>
    </>
  );
}
