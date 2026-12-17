import { AntMazeSimulation } from '../src/simulation';

const maxSimTime = Number(process.argv[2] ?? 240);
const antCount = Number(process.argv[3] ?? 96);
const seedCount = Number(process.argv[4] ?? 10);
const dt = 1 / 60;

console.log(`Running ${seedCount} seeds (1..${seedCount}), antCount=${antCount}, maxTime=${maxSimTime}s...`);
let solved = 0;
let cleared1 = 0;
let maxOverlapAll = 0;
const tStart = performance.now();

for (let seed = 1; seed <= seedCount; seed++) {
  const sim = new AntMazeSimulation(seed, antCount);
  let backups = 0;
  let maxBacktrack = 0;
  let peakX = sim.load.x;
  let inBackup = false;
  let backupStartPeak = sim.load.x;
  let maxX = sim.load.x;
  let totalRot = 0;
  let prevAngle = sim.load.angle;

  const steps = Math.ceil(maxSimTime / dt);
  for (let k = 0; k < steps; k++) {
    sim.step(dt);
    if (sim.load.x > maxX) maxX = sim.load.x;
    let da = sim.load.angle - prevAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    totalRot += Math.abs(da);
    prevAngle = sim.load.angle;

    if (sim.load.x > peakX) {
      peakX = sim.load.x;
      inBackup = false;
    } else {
      const pullBack = peakX - sim.load.x;
      if (pullBack > maxBacktrack) maxBacktrack = pullBack;
      if (!inBackup && pullBack > 0.65) {
        backups++;
        inBackup = true;
        backupStartPeak = peakX;
      }
      if (inBackup && sim.load.x > backupStartPeak - 0.15) {
        inBackup = false;
      }
    }

    if (sim.done) break;
  }

  if (sim.through >= 1) cleared1++;
  if (sim.done) solved++;
  if (sim.maxOverlapObserved > maxOverlapAll) maxOverlapAll = sim.maxOverlapObserved;

  const s1 = sim.slit1Time !== null ? `${sim.slit1Time.toFixed(1)}s` : '---';
  const s2 = sim.slit2Time !== null ? `${sim.slit2Time.toFixed(1)}s` : '---';
  console.log(
    `seed=${String(seed).padStart(2)} | through=${sim.through} done=${String(sim.done).padEnd(5)} | slit1=${s1.padStart(6)} slit2=${s2.padStart(6)} | maxBack=${maxBacktrack.toFixed(2).padStart(4)}cm(${backups}) | rot=${(totalRot * 180 / Math.PI).toFixed(0).padStart(4)}deg | maxOverlap=${sim.maxOverlapObserved.toExponential(1)}`,
  );
}

const wallMs = performance.now() - tStart;
console.log(
  `\nSummary: ${solved}/${seedCount} cleared BOTH slits (${cleared1}/${seedCount} cleared Slit 1) | maxOverlap=${maxOverlapAll.toExponential(2)} | wallTime=${(wallMs / 1000).toFixed(2)}s`,
);
