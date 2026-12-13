import { useEffect, useRef } from "react";
import initSkinScan from "../lib/skinScan.js";

export default function Scanner() {
  const ref = useRef(null);
  useEffect(() => initSkinScan(ref.current), []);

  return (
    <figure ref={ref} className="scanner" role="img"
      aria-label="A magnifying lens moves over skin and names what it finds: acne, large pores, signs of aging, oily and dry skin.">
      <div className="scanner-disc"><canvas /></div>
      <div className="scanner-readout" data-readout aria-hidden="true">
        <span className="sr-label" data-readout-label>Scanning</span>
        <span className="sr-name" data-readout-name>Acne</span>
        <span className="sr-score" data-readout-score>…</span>
      </div>
    </figure>
  );
}
