import { CARE, ORDER, condKey, condName } from "../data/care.js";
import SkinLens from "./SkinLens.jsx";
import Icon from "./Icon.jsx";
import { cleanTime } from "../lib/speed.js";

const TIPS = [
  { label: "Natural light", icon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19" },
  { label: "No makeup", icon: "M12 3c3 4 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 3-7 6-11Z" },
  { label: "Close-up", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4M11 8v6M8 11h6" },
];

const pct = (n) => Number(n).toFixed(1);
const items = (list) => list.map((x) => <li key={x}>{x}</li>);

function Meta({ data }) {
  if (!data.model_name || !data.elapsed) return null;
  return <p className="result-meta">Analyzed with {data.model_name} in {cleanTime(data.elapsed)}</p>;
}

function Candidates({ title, list }) {
  if (!list?.length) return null;
  return (
    <section className="result-block">
      <h3 className="with-icon"><Icon name="list" />{title}</h3>
      <ul className="candidates">
        {list.map((c) => (
          <li key={c.label} style={{ "--value": `${c.confidence}%` }}>
            <span className="cand-name">{condName(c.label)}</span>
            <span className="cand-bar"><span /></span>
            <span className="cand-pct">{pct(c.confidence)}%</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Ok({ data }) {
  const care = CARE[condKey(data.label)];
  return (
    <article className="result result-ok">
      <p className="result-kicker">Most likely condition</p>
      <h2 className="result-name">{care ? care.name : condName(data.label)}</h2>
      <div className="confidence" style={{ "--value": `${data.confidence}%` }}>
        <div className="confidence-head"><span>Model confidence</span><strong>{pct(data.confidence)}%</strong></div>
        <div className="meter" role="progressbar" aria-valuenow={data.confidence} aria-valuemin={0} aria-valuemax={100} aria-label="Model confidence"><span /></div>
        <Meta data={data} />
      </div>

      {care && (
        <>
          <section className="result-block"><h3 className="with-icon"><Icon name="info" />What it means</h3><p>{care.about}</p></section>
          <section className="care" aria-labelledby="care-title">
            <h3 id="care-title" className="with-icon"><Icon name="care" />How to care</h3>
            <div className="routine">
              <div><h4 className="with-icon"><Icon name="sun" size={16} />Morning</h4><ol>{items(care.morning)}</ol></div>
              <div><h4 className="with-icon"><Icon name="moon" size={16} />Night</h4><ol>{items(care.night)}</ol></div>
            </div>
            <h4 className="with-icon"><Icon name="check" size={16} />Look for</h4>
            <ul className="ingredients">{items(care.look_for)}</ul>
            <h4 className="with-icon"><Icon name="ban" size={16} />Avoid</h4>
            <ul className="avoid">{items(care.avoid)}</ul>
            <p className="new-product-note">Add one new product at a time and give it 4–8 weeks.</p>
          </section>
          <section className="result-block doctor"><h3 className="with-icon"><Icon name="doctor" />See a dermatologist if</h3><p>{care.doctor}</p></section>
        </>
      )}
      <Candidates title="Other possibilities" list={data.top_k?.slice(1)} />
    </article>
  );
}

function Uncertain({ data }) {
  return (
    <article className="result result-uncertain">
      <p className="result-kicker">Not certain yet</p>
      <h2 className="result-name">The model is torn between conditions</h2>
      <p>{data.reason}</p>
      <Meta data={data} />
      <Candidates title="Top candidates" list={data.top_k} />
      <section className="result-block">
        <h3>For a clearer result</h3>
        <ul className="tips">
          <li>Move closer to the area you want to check.</li>
          <li>Hold your phone steady.</li>
          <li>Use even light, no hard shadows or flash.</li>
          <li>Try another model.</li>
        </ul>
      </section>
      <section className="result-block">
        <h3>Safe to start now</h3>
        <p>Gentle cleanser twice a day, fragrance-free moisturizer, and SPF 30 every morning.</p>
      </section>
    </article>
  );
}

function Rejected({ data }) {
  return (
    <article className="result result-rejected">
      <p className="result-kicker">Photo not analyzed</p>
      <h2 className="result-name">This doesn't look like a skin photo</h2>
      <p>{data.reason}</p>
      <Meta data={data} />
      <section className="result-block">
        <h3>Try again</h3>
        <ul className="tips">
          <li>Close-up of facial skin only.</li>
          <li>Use a color photo.</li>
          <li>Turn off beauty filters.</li>
        </ul>
      </section>
    </article>
  );
}

export default function Result({ data }) {
  if (!data) {
    return (
      <article className="result result-empty">
        <h2 className="result-name">For the best result</h2>
        <ul className="photo-tips">
          {TIPS.map((t) => (
            <li key={t.label}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
              {t.label}
            </li>
          ))}
        </ul>
        <h3>What we check</h3>
        <ul className="mini-lenses">
          {ORDER.map((k) => (
            <li key={k}><SkinLens type={k} /><span>{CARE[k].name}</span></li>
          ))}
        </ul>
        <p className="privacy">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M6 11h12v9H6v-9Zm2 0V8a4 4 0 0 1 8 0v3" /></svg>
          Your photo is not saved
        </p>
      </article>
    );
  }
  const View = data.status === "ok" ? Ok : data.status === "uncertain" ? Uncertain : Rejected;
  return (
    <>
      <View data={data} />
    </>
  );
}
