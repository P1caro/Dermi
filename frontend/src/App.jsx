import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Check from "./pages/Check.jsx";

export default function App() {
  const { pathname, hash } = useLocation();
  const isCheck = pathname === "/scan";

  useEffect(() => {
    document.body.className = isCheck ? "page-upload" : "page-home";
    document.title = isCheck ? "Skin scan | Dermi" : "Dermi | Healthy skin starts with one photo";
  }, [isCheck]);

  // Router tidak menggulir ke #anchor sendiri
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" to="/" aria-label="Dermi, home">
            <span className="brand-mark" aria-hidden="true" />
            <span>Dermi</span>
          </Link>
          <nav className="nav" aria-label="Main navigation">
            <Link to="/#conditions">Skin conditions</Link>
            <Link to="/#how-it-works">How it works</Link>
            <Link className="btn btn-small" to="/scan">Scan skin</Link>
          </nav>
        </div>
      </header>

      <main id="main">
        <Routes>
          <Route path="/scan" element={<Check />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <footer className="footer">
        <p className="warning">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20L12 3Zm0 7v5m0 3v.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span><strong>Not a medical diagnosis.</strong> See a dermatologist if symptoms persist.</span>
        </p>
      </footer>
    </>
  );
}
