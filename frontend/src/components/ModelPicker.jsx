import { useEffect, useRef, useState } from "react";
import { cleanTime, speedWord } from "../lib/speed.js";

export default function ModelPicker({ models, selected, status, onChoose }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(null);
  const root = useRef(null);
  const button = useRef(null);
  const list = useRef(null);

  const current = models.find((m) => m.id === selected);
  const enabled = models.filter((m) => m.available);

  useEffect(() => {
    if (!open) return;
    list.current.focus();
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("click", outside);
    return () => document.removeEventListener("click", outside);
  }, [open]);

  function toggle() {
    setActive(selected);
    setOpen((v) => !v);
  }

  function choose(model) {
    if (!model?.available) return;
    onChoose(model.id);
    setOpen(false);
    button.current.focus();
  }

  function onKeyDown(e) {
    const i = enabled.findIndex((m) => m.id === active);
    const move = (n) => setActive(enabled[Math.max(0, Math.min(enabled.length - 1, n))]?.id);
    if (e.key === "ArrowDown") { e.preventDefault(); move(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); move(0); }
    else if (e.key === "End") { e.preventDefault(); move(enabled.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(models.find((m) => m.id === active)); }
    else if (e.key === "Escape") { setOpen(false); button.current.focus(); }
    else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div className="model-picker" ref={root}>
      <span className="picker-label" id="model-label">Model</span>
      <button ref={button} className="picker-button" type="button" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby="model-label model-current" disabled={!models.length} onClick={toggle}>
        <span className="picker-current" id="model-current">
          <strong>{current ? current.name : status.title}</strong>
          <span>{current ? speedWord(current.speed) : status.text}</span>
        </span>
        <svg className="chevron" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="picker-menu">
          <ul ref={list} role="listbox" tabIndex={-1} aria-labelledby="model-label"
            aria-activedescendant={active ? `opt-${active}` : undefined} onKeyDown={onKeyDown}>
            {models.map((m) => (
              <li key={m.id} id={`opt-${m.id}`} role="option" aria-selected={m.id === selected}
                aria-disabled={m.available ? undefined : true} className={m.id === active ? "is-active" : undefined}
                onClick={(e) => { e.preventDefault(); choose(m); }}>
                <span className="opt-main">
                  <span className="opt-name">{m.name}</span>
                  <span className="opt-summary">{m.available ? speedWord(m.speed) : m.note}</span>
                </span>
                <span className="opt-stats">
                  <span className="opt-acc">{String(m.skin_acc).replace(",", ".")}%</span>
                  <span className="opt-speed">{cleanTime(m.speed)}</span>
                </span>
                <svg className="opt-check" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </li>
            ))}
          </ul>
          <p className="picker-foot">Test accuracy on 7 skin conditions, and time per photo on a CPU.</p>
        </div>
      )}
    </div>
  );
}
