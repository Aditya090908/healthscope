import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RefreshCw } from 'lucide-react';
import Globe from './Globe.jsx';
import { cdcData, useFeed, whoData } from './feeds.js';
import { reportUrl } from '../services/whoApi.js';
import './explore.css';

const chapters = ['Global map', 'Disease trends', 'Reports'];

function Source({ feed, label }) {
  const time = feed.time?.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
  return (
    <div className="feed-status">
      <span role="status">{label} · {feed.loading ? 'Connecting…' : feed.error ?
        (time ? 'Showing saved results from '+time : 'Feed unavailable') : 'Checked '+time}</span>
      <button aria-label={'Refresh '+label} disabled={feed.loading} onClick={feed.refresh}>
        <RefreshCw size={15} className={feed.loading ? 'animate-spin' : ''} />
      </button>
    </div>
  );
}

function Trends({ feed }) {
  const [choice, setChoice] = useState('Malaria');
  const {rows = [], year, week, complete} = feed.data || {};
  const row = rows.find(item => item.disease === choice) || rows[0];
  const values = row && [row.cumulative_ytd, row.previous_year_cumulative_ytd];
  const max = values && Math.max(1,...values.map(item => item?.value ?? 0));
  return (
    <>
      <div className="kicker">CDC · U.S. residents</div>
      <h2>Disease trends<b>.</b></h2>
      {row ? <>
        <select aria-label="CDC disease category" value={row.disease} onChange={e => setChoice(e.target.value)}>
          {rows.map(item => <option key={item.disease}>{item.disease}</option>)}
        </select>
        <div className="chart-note">Provisional cases through week {week} · Year to date{!complete && ' · Partial feed'}</div>
        {values.map((item,i) => (
          <div className="measure" key={i}>
            <span>{year-i}</span>
            <div>{typeof item?.value === 'number' && <i style={{width: (100*item.value/max)+'%'}} />}</div>
            <strong>{item?.value?.toLocaleString('en-US') ?? item?.flag_meaning ?? 'Unavailable'}</strong>
          </div>
        ))}
      </> : <p>{feed.loading ? 'Retrieving the latest reporting week…' : 'No U.S. resident comparisons available.'}</p>}
      <Source feed={feed} label="CDC NNDSS" />
      <a className="glass" href="#/surveillance">Open surveillance <ArrowUpRight /></a>
    </>
  );
}

function Reports({ feed, index, onSelect }) {
  const reports = feed.data || [];
  const report = reports[index];
  const url = reportUrl(report?.url);
  const step = delta => onSelect(reports[(index + delta + reports.length)%reports.length].id);
  return (
    <>
      <div className="kicker">Disease Outbreak News</div>
      <h2>WHO reports<b>.</b></h2>
      {report ? (
        <div className="bulletin" aria-live="polite">
          <div className="pager">
            <button aria-label="Previous WHO report" onClick={() => step(-1)}><ChevronLeft /></button>
            <span>{index+1} / {reports.length}</span>
            <button aria-label="Next WHO report" onClick={() => step(1)}><ChevronRight /></button>
            <time>{new Date(report.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time>
          </div>
          <h3>{url ? <a href={url} target="_blank" rel="noreferrer">{report.title}{'\u00a0'}<ArrowUpRight /></a> : report.title}</h3>
          <small>{report.place ? 'Approximate country location · '+report.place.name : 'No single country mapped'}</small>
        </div>
      ) : <p>{feed.loading ? 'Retrieving WHO publications…' : 'No reports available.'}</p>}
      <Source feed={feed} label="WHO" />
      <div className="actions">
        <a className="glass" href="#/alerts">All reports <ArrowUpRight /></a>
        <a className="text-link" href="#/map">Simulated map <ArrowRight /></a>
      </div>
    </>
  );
}

export default function Explorer() {
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [selectedId, setSelectedId] = useState(null);
  const [needCDC, setNeedCDC] = useState(false);
  const who = useFeed(whoData);
  const cdc = useFeed(cdcData, needCDC);
  const reports = who.data || [];
  const index = Math.max(0,reports.findIndex(report => report.id === selectedId));
  const progress = useRef(0);
  const sections = useRef([]);
  const scrollTo = i => sections.current[i].scrollIntoView({behavior:reduced ? 'instant' : 'smooth'});
  function select(id) {
    setSelectedId(id);
    if (chapter !== 2) scrollTo(2);
  }

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const preference = () => setReduced(media.matches);
    const update = () => {
      const [a,b,c] = sections.current.map(el => el.offsetTop);
      const n = scrollY < b ? (scrollY-a)/(b-a) : 1 + (scrollY-b)/(c-b);
      progress.current = Math.max(0,Math.min(2,n));
      setChapter(Math.round(progress.current));
      if (n > .06) setNeedCDC(true);
    };
    update();
    const observer = new ResizeObserver(update);
    sections.current.forEach(el => observer.observe(el));
    media.addEventListener('change',preference);
    window.addEventListener('scroll',update,{passive:true});
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll',update);
      media.removeEventListener('change',preference);
    };
  }, []);

  return (
    <div className={'orbit chapter-'+chapter+(paused ? ' paused' : '')}>
      <header>
        <button className="brand" onClick={() => scrollTo(0)} aria-label="PULSE-19 home"><Activity /> PULSE-19</button>
        <nav aria-label="Explore PULSE-19">
          <button aria-current={chapter===0} onClick={() => scrollTo(0)}>Explore</button>
          <button aria-current={chapter===2} onClick={() => scrollTo(2)}>WHO reports</button>
          <button aria-current={chapter===1} onClick={() => scrollTo(1)}>CDC surveillance</button>
        </nav>
        <a href="#/overview" className="dashboard"><span><em>Open </em>dashboard</span><ArrowUpRight /></a>
      </header>
      <Globe progress={progress} reports={reports} selected={reports[index]} onSelect={select}
        paused={paused} reduced={reduced} chapter={chapter} />
      <main>
        {chapters.map((name,i) => (
          <section key={name} aria-label={name} ref={el => { sections.current[i]=el; }}>
            <div className="copy">
              {i===0 ? <>
                <div className="kicker">Global overview</div>
                <h1>Global health<br/>intelligence<b>.</b></h1>
                <p>Track outbreaks and U.S. disease trends.</p>
                <div className="actions">
                  <button className="glass" onClick={() => scrollTo(2)}>Explore map <ArrowRight /></button>
                  <button className="connection" onClick={who.error ? who.refresh : () => scrollTo(2)}>
                    <i data-ready={!!reports.length && !who.error} />
                    {who.error ? 'Retry WHO feed' : who.loading ? 'Connecting to WHO' : reports.length ? 'WHO reports' : 'No WHO reports'}
                  </button>
                </div>
              </> : i===1 ? <Trends feed={cdc} /> : <Reports feed={who} index={index} onSelect={select} />}
            </div>
          </section>
        ))}
      </main>
      <footer>
        <button className="scroll-cue" onClick={() => scrollTo((chapter+1)%3)}>
          {chapter===2 ? <ArrowUp /> : <ArrowDown />} {chapter===2 ? 'Back to top' : 'Scroll to explore'}
        </button>
        {!reduced && <button className="motion" aria-label={paused?'Resume animation':'Pause animation'} onClick={() => setPaused(!paused)}>
          {paused ? <Play size={14}/> : <Pause size={14}/>}
        </button>}
        <nav aria-label="Chapters">
          {chapters.map((name,i) => <button key={name} onClick={() => scrollTo(i)} aria-current={chapter===i?'step':undefined}>
            <span>0{i+1}</span>{name}
          </button>)}
        </nav>
      </footer>
    </div>
  );
}
