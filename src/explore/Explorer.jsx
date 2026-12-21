import { lazy, Suspense, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RefreshCw } from 'lucide-react';
import { useScene, useSimpleScene, usePointer } from './useScene.js';
import '@fontsource-variable/sora';
import { cdcData, useFeed, whoData } from './feeds.js';
import { reportUrl } from '../services/whoApi.js';
import './explore.css';

const Globe = lazy(() => import('./Globe.jsx'));

function Headline({ lines, className }) {
  return <span className={className}>
    {lines.map(line => <span className="headline-row" key={line}>
      {line.split(' ').map((word,i) => <span key={word} className="word">
        <span className="word-inner">{i ? ' ' : ''}{word}</span>
      </span>)}
    </span>)}
  </span>;
}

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
            <div>{typeof item?.value === 'number' && <i style={{transform: 'scaleX('+(item.value/max)+')'}} />}</div>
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
        <a className="text-link" href="#/map">Demo data map <ArrowRight /></a>
      </div>
    </>
  );
}

export default function Explorer() {
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const simple = useSimpleScene();
  const root = useRef(null);
  const travel = useRef(0);
  const [selectedId, setSelectedId] = useState(null);
  const [needCDC, setNeedCDC] = useState(false);
  const who = useFeed(whoData);
  const cdc = useFeed(cdcData, needCDC);
  const reports = who.data || [];
  const index = Math.max(0,reports.findIndex(report => report.id === selectedId));
  const progress = useRef(0);
  const sections = useRef([]);
  const scrollTo = useScene({ root, sections, progress, travel, simple, paused, setChapter, setNeedCDC });
  usePointer(root,!simple && !paused);
  function select(id) {
    setSelectedId(id);
    if (chapter !== 2) scrollTo(2);
  }

  function globe(staticChapter) {
    return <Suspense fallback={null}>
      <Globe progress={progress} travel={travel} reports={reports} selected={reports[index]} onSelect={select}
        paused={paused} reduced={simple} chapter={staticChapter ?? chapter} />
    </Suspense>;
  }

  return (
    <div ref={root} className={'orbit chapter-'+chapter+(paused ? ' paused' : '')+(simple ? ' simple' : ' cinematic')}>
      <div className="sky" aria-hidden="true"><div className="stars" /></div>
      <div className="journey-meter" aria-hidden="true" />
      <div className="cursor-light" aria-hidden="true" />
      <header>
        <button className="brand" onClick={() => scrollTo(0)} aria-label="PULSE-19 home"><Activity /><span>PULSE<span className="brand-dash">-</span>19</span></button>
        <nav aria-label="Explore PULSE-19">
          <button aria-current={chapter===0} onClick={() => scrollTo(0)}>Explore</button>
          <button aria-current={chapter===2} onClick={() => scrollTo(2)}>WHO reports</button>
          <button aria-current={chapter===1} onClick={() => scrollTo(1)}>CDC surveillance</button>
        </nav>
        <a href="#/overview" className="dashboard" data-magnet><span><em>Open </em>dashboard</span><ArrowUpRight /></a>
      </header>
      {!simple && globe()}
      <main>
        {chapters.map((name,i) => (
          <section key={name} aria-label={name} className={i===0?'hero':'feed-section'} ref={el => { sections.current[i]=el; }}>
            <div className="stage">
              {simple && globe(i)}
              {i===0 && <>
                <div className="veil veil-near" aria-hidden="true" />
                <div className="veil veil-far" aria-hidden="true" />
              </>}
              <div className="copy">
                {i===0 ? <>
                  <div className="kicker"><Activity aria-hidden="true" /> Global health intelligence</div>
                  <h1 aria-label="THE WORLD IS ALWAYS CHANGING. STAY AHEAD OF WHAT'S NEXT.">
                    <Headline className="first-line" lines={['THE WORLD','IS ALWAYS','CHANGING.']} />
                    <Headline className="next-line" lines={['STAY AHEAD',"OF WHAT'S",'NEXT.']} />
                  </h1>
                  <div className="actions">
                    <button className="glass" data-magnet onClick={() => scrollTo(2)}>Explore map <ArrowRight /></button>
                    <button className="connection" onClick={who.error ? who.refresh : () => scrollTo(2)}>
                      <i data-ready={!!reports.length && !who.error} />
                      {who.error ? 'Retry WHO feed' : who.loading ? 'Connecting to WHO' : reports.length ? 'WHO reports' : 'No WHO reports'}
                    </button>
                  </div>
                </> : i===1 ? <Trends feed={cdc} /> : <Reports feed={who} index={index} onSelect={select} />}
              </div>
            </div>
            {simple && i===0 && <p className="still-message">STAY AHEAD OF WHAT'S NEXT.</p>}
          </section>
        ))}
      </main>
      <footer>
        <button className="scroll-cue" onClick={() => scrollTo((chapter+1)%3)}>
          {chapter===2 ? <ArrowUp /> : <ArrowDown />} {chapter===2 ? 'Back to top' : 'Scroll to explore'}
        </button>
        {!simple && <button className="motion" aria-label={paused?'Resume animation':'Pause animation'} onClick={() => setPaused(!paused)}>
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
