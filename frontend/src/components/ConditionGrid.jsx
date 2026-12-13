import { useEffect, useRef, useState } from "react";
import SkinLens from "./SkinLens.jsx";
import { CARE, ORDER } from "../data/care.js";
import { INFO } from "../data/conditionInfo.js";

export default function ConditionGrid({ children }) {
  const [key, setKey] = useState(ORDER[0]); // isi terakhir tetap ada selama animasi menutup
  const [open, setOpen] = useState(false);
  const panel = useRef(null);

  function toggle(k) {
    setOpen(!(open && k === key));
    setKey(k);
  }

  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    // Di layar kecil panelnya ada di bawah
    if (window.innerWidth < 900) {
      setTimeout(() => panel.current.scrollIntoView({ behavior: "smooth", block: "nearest" }), 350);
    }
    return () => document.removeEventListener("keydown", esc);
  }, [open, key]);

  return (
    <div className={open ? "explorer is-open" : "explorer"}>
      <div className="explorer-main">
        {children}
        <ul className="lens-grid">
          {ORDER.map((k) => (
            <li key={k}>
              <button type="button" aria-expanded={open && k === key} aria-controls="condition-panel" onClick={() => toggle(k)}>
                <SkinLens type={k} />
                <strong>{CARE[k].name}</strong>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <aside ref={panel} id="condition-panel" className="side" aria-live="polite" inert={open ? undefined : true}>
        <div className="side-card" key={key}>
          <button type="button" className="side-close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
          <SkinLens type={key} />
          <h3>{CARE[key].name}</h3>
          <p>{INFO[key].what}</p>
          <h4>Common causes</h4>
          <ul>{INFO[key].causes.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      </aside>
    </div>
  );
}
