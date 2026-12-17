import type { CSSProperties } from 'react';
import type { GameSnapshot } from '../game/engine';
import { formatScore, formatTime } from '../game/format';
import type { TableConfig } from '../game/types';

interface ScorePanelProps {
  film: boolean;
  snap: GameSnapshot | null;
  table: TableConfig;
  highScore: number;
  eyebrow: string;
}

function scoreFontSize(film: boolean, len: number): string | undefined {
  if (film) {
    if (len > 10) return 'clamp(28px, 2.6vw, 50px)';
    if (len > 8) return 'clamp(34px, 3.2vw, 62px)';
    return undefined;
  }
  if (len > 10) return 'clamp(24px, 2.2vw, 40px)';
  if (len > 8) return 'clamp(28px, 2.8vw, 48px)';
  return undefined;
}

function phaseText(snap: GameSnapshot): string {
  if (snap.gameOver) return 'Game over';
  if (snap.phase === 'ready') return 'Ready';
  if (snap.phase === 'saucer') return 'In saucer';
  if (snap.phase === 'ballLost') return 'Ball lost';
  return 'In play';
}

export default function ScorePanel({ film, snap, table, highScore, eyebrow }: ScorePanelProps) {
  const score = snap?.score ?? 0;
  const multiplier = snap?.multiplier ?? 1;
  const combo = snap?.combo ?? 0;
  const comboTimer = snap?.comboTimer ?? 0;
  const bonus = snap?.bonus ?? 1;
  const bonusValue = snap?.bonusValue ?? 1000;
  const time = snap?.time ?? 0;
  const maxCombo = snap?.maxCombo ?? 0;
  const ballsTotal = snap?.ballsTotal ?? 3;
  const ballNumber = snap?.ballNumber ?? 1;
  const ballLost = snap?.ballState === 'drained';
  const gameOver = snap?.gameOver ?? false;
  const scoreText = formatScore(score);
  const size = scoreFontSize(film, scoreText.length);
  const tagline = table.tagline || table.theme.tagline || '';
  const desc = table.description || tagline || 'A custom table, built in the Table Lab.';
  const comboPct = Math.max(0, Math.min(1, comboTimer / 3.2)) * 100;
  const scoreStyle = size ? ({ fontSize: size } as CSSProperties) : undefined;

  return (
    <>
      <header>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="table-title">{table.name}</h1>
        {tagline ? <p className="tagline">{tagline}</p> : null}
      </header>

      <section className="glass-card score-card" aria-label="Score">
        <div className="section-label">Score</div>
        <div className="score-value" style={scoreStyle}>
          {scoreText}
        </div>
        <div className="score-meta">
          <span>
            Ball {ballNumber} of {ballsTotal}
          </span>
          <b>&times;{multiplier} multiplier</b>
        </div>
        <div className="ball-row">
          <span>Balls</span>
          {Array.from({ length: ballsTotal }, (_, i) => {
            const n = i + 1;
            const drained = n < ballNumber || (n === ballNumber && (ballLost || gameOver));
            const current = n === ballNumber && !drained;
            return <span key={n} className={`ball-dot${drained ? ' drained' : ''}${current ? ' current' : ''}`} />;
          })}
          <span style={{ marginLeft: 'auto', color: 'var(--text)' }}>{snap ? phaseText(snap) : 'Loading'}</span>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <div className="glass-card stat-card">
          <div className="section-label">Multiplier</div>
          <div className="stat-value accent" style={{ marginTop: 8 }}>
            &times;{multiplier}
          </div>
          <div className="combo-bar">
            <i style={{ width: `${comboPct}%` }} />
          </div>
          <div className="stat-sub">
            {combo} hit combo{combo > 0 ? ` \u00b7 ${Math.max(0, comboTimer).toFixed(1)}s` : ''}
          </div>
        </div>
        <div className="glass-card stat-card">
          <div className="section-label">Bonus pot</div>
          <div className="stat-value secondary" style={{ marginTop: 8 }}>
            {bonus}&times;
          </div>
          <div className="stat-sub">
            +{formatScore(bonusValue)} at drain
          </div>
        </div>
      </div>

      <div className="telemetry">
        <div>
          <span>Time</span>
          <b>{formatTime(time)}</b>
        </div>
        <div>
          <span>Best combo</span>
          <b>{maxCombo > 0 ? `${maxCombo} hits` : '\u2014'}</b>
        </div>
        <div>
          <span>High score</span>
          <b>{highScore > 0 ? formatScore(highScore) : '\u2014'}</b>
        </div>
      </div>

      {film ? (
        <div className="glass-card film-info">
          <div className="section-label">Table brief</div>
          <p className="desc">{desc}</p>
        </div>
      ) : (
        <div className="glass-card actions-card">
          <div className="section-label">Controls</div>
          <div className="controls-hint" style={{ marginTop: 10 }}>
            <span className="group">
              <span className="keycap">A</span>
              <span className="keycap">&larr;</span> Left flipper
            </span>
            <span className="group">
              <span className="keycap">L</span>
              <span className="keycap">&rarr;</span> Right flipper
            </span>
            <span className="group">
              <span className="keycap">Space</span> Launch
            </span>
            <span className="group">
              <span className="keycap">N</span> New game
            </span>
            <span className="group">
              <span className="keycap">M</span> Mute
            </span>
          </div>
          <p className="hint">
            Click or tap the left / right half of the table to flip. A tap on the plunger launches the ball. Turn on the AI demo
            to watch a predictive bot play this exact table.
          </p>
        </div>
      )}
    </>
  );
}
