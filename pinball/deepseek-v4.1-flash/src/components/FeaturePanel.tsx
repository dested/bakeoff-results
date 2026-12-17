import type { CSSProperties } from 'react';
import type { GameSnapshot } from '../game/engine';
import { formatCompact, formatScore } from '../game/format';
import type { TableConfig } from '../game/types';

export interface FeedItem {
  key: string;
  text: string;
  points?: number;
  color: string;
}

interface FeaturePanelProps {
  film: boolean;
  snap: GameSnapshot | null;
  feed: FeedItem[];
  table: TableConfig;
}

function fc(color: string): CSSProperties {
  return { '--fc': color } as CSSProperties;
}

export default function FeaturePanel({ film, snap, feed, table }: FeaturePanelProps) {
  const f = snap?.features;
  const visibleFeed = feed.slice(0, film ? 7 : 5);
  const bumpers = f?.bumpers ?? [];
  const lanes = f?.lanes ?? [];
  const banks = f?.banks ?? [];
  const targets = f?.targets ?? [];
  const spinners = f?.spinners ?? [];
  const saucers = f?.saucers ?? [];
  const standups = targets.filter((t) => t.kind === 'standup');
  const hasFeatures =
    bumpers.length + lanes.length + banks.length + standups.length + spinners.length + saucers.length > 0;
  const bumperHits = bumpers.reduce((a, b) => a + b.hits, 0);
  const litLanes = lanes.filter((l) => l.lit).length;
  const bankDown = banks.reduce((a, b) => a + b.down, 0);
  const bankTotal = banks.reduce((a, b) => a + b.total, 0);
  const spinnerSpins = spinners.reduce((a, s) => a + s.spins, 0);
  const saucerHeld = saucers.some((s) => s.held);

  return (
    <>
      <section className="glass-card feed-card" aria-label="Game feed">
        <div className="section-head">
          <span className="title">
            <span className="live-dot" style={{ width: 6, height: 6 }} /> Game feed
          </span>
          <span className="meta">{visibleFeed.length > 0 ? 'Live scoring' : 'Standby'}</span>
        </div>
        {visibleFeed.length === 0 ? (
          <div className="feed-list">
            <div className="feed-empty">
              <b>NO ACTION YET</b>
              <span>
                {film
                  ? 'The AI is lining up its first shot\u2026'
                  : 'Press Space or tap the table to launch the ball and start scoring.'}
              </span>
            </div>
          </div>
        ) : (
          <ul className="feed-list">
            {visibleFeed.map((it) => (
              <li className="feed-item" key={it.key}>
                <span className="feed-dot" style={{ background: it.color, boxShadow: `0 0 8px ${it.color}` }} />
                <span className="feed-text">{it.text}</span>
                {it.points && it.points > 0 ? <span className="feed-points">+{formatScore(it.points)}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass-card features-card" aria-label="Table features">
        <div className="section-head">
          <span className="title">Table features</span>
          <span className="meta">{table.name}</span>
        </div>
        <div className="features-scroll">
          {bumpers.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>Pop bumpers</span>
                <span>
                  {bumperHits} hit{bumperHits === 1 ? '' : 's'}
                </span>
              </div>
              <div className="chip-grid">
                {bumpers.map((b) => (
                  <span key={b.id} className={`f-chip${b.flash > 0.3 ? ' is-flash' : ''}`} style={fc(b.color)}>
                    <i className="dot" />
                    {b.label} <b>{b.hits}</b>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {lanes.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>Rollover lanes</span>
                <span>
                  {litLanes}/{lanes.length} lit
                </span>
              </div>
              <div className="lane-pills">
                {lanes.map((l) => (
                  <span key={l.id} className={`lane-pill${l.lit ? ' lit' : ''}`} style={fc(l.color)} title={`${l.label} lane \u00b7 ${l.points} pts`}>
                    <span className="bullet">{l.label.slice(0, 2)}</span>
                    Lane
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {banks.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>Drop target banks</span>
                <span>
                  {bankDown}/{bankTotal} down
                </span>
              </div>
              {banks.map((bank) => {
                const pips = targets.filter((t) => t.kind === 'drop' && t.bank === bank.name);
                return (
                  <div key={bank.name} className="bank-row" style={fc(bank.color)}>
                    <span>{bank.name} bank</span>
                    <span className="pips">
                      {pips.map((t) => (
                        <i key={t.id} className={`pip${t.down ? ' down' : ''}`} />
                      ))}
                    </span>
                    <span className="count">
                      {bank.down}/{bank.total}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          {standups.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>Standup targets</span>
                <span>
                  {standups.length} target{standups.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="chip-grid">
                {standups.map((t) => (
                  <span key={t.id} className="f-chip" style={fc(t.color)} title={`${t.points} points`}>
                    <i className="dot" />
                    {t.label} <b>{formatCompact(t.points)}</b>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {spinners.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>Spinners</span>
                <span>
                  {spinnerSpins} spin{spinnerSpins === 1 ? '' : 's'}
                </span>
              </div>
              {spinners.map((s, i) => {
                const pct = Math.max(4, Math.min(100, (s.speed / 70) * 100));
                return (
                  <div key={`${s.label}-${i}`} className="spin-row" style={fc(s.color)}>
                    <span>{s.label}</span>
                    <div className="meter">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="num">
                      {s.spins} spin{s.spins === 1 ? '' : 's'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          {saucers.length > 0 ? (
            <div className="feature-group">
              <div className="feature-caption">
                <span>{saucers.length === 1 ? 'Saucer' : 'Saucers'}</span>
                <span>{saucerHeld ? 'Ball held' : 'Armed'}</span>
              </div>
              {saucers.map((s) => {
                const every = Math.max(0, Math.min(10, Math.floor(s.every)));
                const prog = every > 0 ? s.captures % every : 0;
                const ready = every > 0 && s.captures > 0 && prog === 0;
                return (
                  <div key={s.id} className={`saucer-box${s.held ? ' held' : ''}`} style={fc(s.color)}>
                    <div className="saucer-orb" />
                    <div className="saucer-info">
                      <div className="name">
                        {s.label}
                        <span>{s.held ? 'CAPTURED' : 'SAUCER'}</span>
                      </div>
                      <div className="pips">
                        {every > 0 ? (
                          Array.from({ length: every }, (_, i) => (
                            <i key={i} className={`jp-pip${ready ? ' ready' : i < prog ? ' filled' : ''}`} />
                          ))
                        ) : (
                          <span className="sub" style={{ marginLeft: 0 }}>
                            {s.captures} capture{s.captures === 1 ? '' : 's'}
                          </span>
                        )}
                        {every > 0 ? (
                          <span className={`sub${ready ? ' ready' : ''}`}>
                            {s.held ? 'Ball held' : ready ? 'Jackpot ready' : `${prog}/${every} to jackpot`}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {!hasFeatures ? (
            <div className="lab-tip">
              This table has no playfield features yet. Open the <b>Table Lab</b> and add bumpers, targets or lanes.
            </div>
          ) : null}
        </div>
      </section>

      {film ? (
        <div className="glass-card film-info">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="title">
              <span className="live-dot" /> Real-time AI demo
            </span>
            <span className="meta">Live</span>
          </div>
          <p className="desc">
            A predictive flipper AI is playing {table.name} live. Every flip, bumper, saucer and jackpot is the real
            simulation, scored by the procedural synth soundtrack and sound effects.
          </p>
        </div>
      ) : null}
    </>
  );
}
