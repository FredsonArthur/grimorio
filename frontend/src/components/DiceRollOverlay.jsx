import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 1400; // Mesmo tempo para rolar (1400ms) e para exibir o número final (1400ms)
const LEAVE_MS = 350;

function obterDestaqueD20(rollData) {
  if (!rollData || rollData.dice !== 20 || !Array.isArray(rollData.rolls)) return '';
  if (rollData.rolls.includes(20)) return 'is-nat20';
  if (rollData.rolls.includes(1)) return 'is-nat1';
  return '';
}

function hashSeed(str) {
  let h = 2166136261;
  const s = String(str || 'roll');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function criarGeometriaDado(faces) {
  const phi = (1 + Math.sqrt(5)) / 2;

  if (faces === 20) {
    const rawVerts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ];
    const maxLen = Math.hypot(1, phi);
    const vertices = rawVerts.map(([x, y, z]) => [x / maxLen, y / maxLen, z / maxLen]);
    const facesIdx = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 12) {
    const a = 1 / Math.sqrt(3);
    const b = a / phi;
    const c = a * phi;
    const rawVerts = [
      [-a, -a, -a], [-a, -a, a], [-a, a, -a], [-a, a, a],
      [a, -a, -a], [a, -a, a], [a, a, -a], [a, a, a],
      [0, -b, -c], [0, -b, c], [0, b, -c], [0, b, c],
      [-b, -c, 0], [-b, c, 0], [b, -c, 0], [b, c, 0],
      [-c, 0, -b], [c, 0, -b], [-c, 0, b], [c, 0, b],
    ];
    const rMax = Math.max(...rawVerts.map(([x, y, z]) => Math.hypot(x, y, z)));
    const vertices = rawVerts.map(([x, y, z]) => [x / rMax, y / rMax, z / rMax]);
    const facesIdx = [
      [3, 11, 9, 1, 18], [3, 18, 16, 2, 13], [3, 13, 15, 7, 11],
      [1, 9, 5, 12, 18], [18, 12, 16], [2, 16, 8, 10, 13],
      [7, 15, 19, 17, 11], [11, 17, 10], [5, 9, 11, 17, 19, 14, 4, 12],
      [0, 16, 18, 12, 4, 8], [6, 15, 13, 10, 8, 14, 19, 17], [0, 8, 10, 2, 16],
    ];
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 10) {
    const n = 5;
    const r = 0.92;
    const h = 1.15;
    const vertices = [[0, h, 0], [0, -h, 0]];
    for (let i = 0; i < n; i += 1) {
      const ang = (i * Math.PI * 2) / n;
      vertices.push([Math.cos(ang) * r, 0, Math.sin(ang) * r]);
    }
    const facesIdx = [];
    for (let i = 0; i < n; i += 1) {
      const prox = (i + 1) % n;
      facesIdx.push([0, 2 + i, 2 + prox]);
      facesIdx.push([1, 2 + prox, 2 + i]);
    }
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 8) {
    const vertices = [
      [0, 1.12, 0],
      [0, -1.12, 0],
      [0.95, 0, 0],
      [0, 0, 0.95],
      [-0.95, 0, 0],
      [0, 0, -0.95],
    ];
    const facesIdx = [
      [0, 3, 2], [0, 2, 5], [0, 5, 4], [0, 4, 3],
      [1, 2, 3], [1, 5, 2], [1, 4, 5], [1, 3, 4],
    ];
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 4) {
    const s = 1.05 / Math.sqrt(3);
    const vertices = [
      [s, s, s],
      [s, -s, -s],
      [-s, s, -s],
      [-s, -s, s],
    ];
    const facesIdx = [
      [0, 1, 2],
      [0, 3, 1],
      [0, 2, 3],
      [1, 3, 2],
    ];
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 100) {
    const rings = 6;
    const sectors = 10;
    const vertices = [];
    const facesIdx = [];
    for (let i = 0; i <= rings; i += 1) {
      const v = i / rings;
      const phiAng = v * Math.PI;
      for (let j = 0; j < sectors; j += 1) {
        const u = j / sectors;
        const thetaAng = u * Math.PI * 2;
        vertices.push([
          Math.sin(phiAng) * Math.cos(thetaAng),
          Math.cos(phiAng),
          Math.sin(phiAng) * Math.sin(thetaAng),
        ]);
      }
    }
    for (let i = 0; i < rings; i += 1) {
      for (let j = 0; j < sectors; j += 1) {
        const nextJ = (j + 1) % sectors;
        const a = i * sectors + j;
        const b = (i + 1) * sectors + j;
        const c = (i + 1) * sectors + nextJ;
        const d = i * sectors + nextJ;
        facesIdx.push([a, b, c, d]);
      }
    }
    return { vertices, faces: facesIdx, isSphere: true };
  }

  const k = 0.92 / Math.sqrt(3);
  const vertices = [
    [-k, -k, -k], [k, -k, -k], [k, k, -k], [-k, k, -k],
    [-k, -k, k], [k, -k, k], [k, k, k], [-k, k, k],
  ];
  const facesIdx = [
    [4, 5, 6, 7],
    [1, 0, 3, 2],
    [5, 1, 2, 6],
    [0, 4, 7, 3],
    [7, 6, 2, 3],
    [0, 1, 5, 4],
  ];
  return { vertices, faces: facesIdx, isSphere: false };
}

function rotacionarPonto([x, y, z], rx, ry, rz) {
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = x * cosY + z1 * sinY;
  const z2 = -x * sinY + z1 * cosY;

  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x2 * cosZ - y1 * sinZ;
  const y3 = x2 * sinZ + y1 * cosZ;

  return [x3, y3, z2];
}

export default function DiceRollOverlay({ latestRoll, onRollComplete }) {
  const [activeRoll, setActiveRoll] = useState(null);
  const [uiPhase, setUiPhase] = useState('idle'); // 'idle' | 'rolling' | 'showing' | 'leaving'
  const canvasRef = useRef(null);
  const playedIdsRef = useRef(new Set());
  const onCompleteRef = useRef(onRollComplete);
  const finishedOnceRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onRollComplete;
  }, [onRollComplete]);

  // Inicia apenas uma vez por roll.id e nunca reinicia por re-render externo
  useEffect(() => {
    if (!latestRoll?.id || latestRoll.type !== 'ROLL' || !latestRoll.rollData) return;
    if (playedIdsRef.current.has(latestRoll.id)) return;

    playedIdsRef.current.add(latestRoll.id);
    finishedOnceRef.current = false;

    const rollToShow = latestRoll;
    setActiveRoll(rollToShow);
    setUiPhase('rolling');

    const tShow = setTimeout(() => {
      setUiPhase('showing');
    }, DURATION_MS);

    const tLeave = setTimeout(() => {
      setUiPhase('leaving');
    }, DURATION_MS * 2);

    const tEnd = setTimeout(() => {
      setActiveRoll(null);
      setUiPhase('idle');
      if (!finishedOnceRef.current) {
        finishedOnceRef.current = true;
        onCompleteRef.current?.(rollToShow);
      }
    }, DURATION_MS * 2 + LEAVE_MS);

    return () => {
      clearTimeout(tShow);
      clearTimeout(tLeave);
      clearTimeout(tEnd);
    };
  }, [latestRoll]);

  // Loop de desenho roda uma única vez para o activeRoll atual
  useEffect(() => {
    if (!activeRoll) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 260;
    const height = 210;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const facesCount = Number(activeRoll.rollData.dice) || 20;
    const count = Math.max(1, Number(activeRoll.rollData.count) || 1);
    const mod = Number(activeRoll.rollData.modifier) || 0;
    const finalTotal = activeRoll.rollData.total;
    const isNat20 =
      facesCount === 20 &&
      Array.isArray(activeRoll.rollData.rolls) &&
      activeRoll.rollData.rolls.includes(20);
    const isNat1 =
      facesCount === 20 &&
      Array.isArray(activeRoll.rollData.rolls) &&
      activeRoll.rollData.rolls.includes(1);

    const geom = criarGeometriaDado(facesCount);
    const radius = 38;
    const floorY = 148;
    const gravity = 1480;
    const restitution = 0.45;
    const frictionFloor = 0.86;

    const seedA = hashSeed(activeRoll.id);
    const seedB = hashSeed(`${activeRoll.id}-b`);
    const dirX = seedA > 0.5 ? 1 : -1;

    const state = {
      x: dirX * 92,
      y: 52,
      vx: -dirX * (160 + seedA * 60),
      vy: -95 - seedB * 50,
      rx: seedA * Math.PI * 2,
      ry: seedB * Math.PI * 2,
      rz: (seedA - 0.5) * 1.4,
      vrx: (5.2 + seedA * 3.5) * dirX,
      vry: (6.5 + seedB * 4.0) * (seedB > 0.5 ? 1 : -1),
      vrz: (3.4 + seedA * 2.2) * dirX,
      displayNum: Math.floor(Math.random() * facesCount) + 1,
      lastScramble: 0,
      settledPose: null,
    };

    let rafId;
    let lastTime = performance.now();
    const startTime = lastTime;

    function desenharCena(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;
      const elapsed = now - startTime;

      if (elapsed < DURATION_MS) {
        // Fase 1: Física de arremesso e quique nas quinas
        state.vy += gravity * dt;
        state.x += state.vx * dt;
        state.y += state.vy * dt;
        state.vx *= Math.pow(0.96, dt * 60);

        if (state.y + radius * 0.72 >= floorY) {
          state.y = floorY - radius * 0.72;

          if (Math.abs(state.vy) > 36) {
            state.vy = -state.vy * restitution;
            state.vx *= frictionFloor;

            const cornerKick = (Math.sin(state.rx * 2 + state.ry) * 0.5 + 0.5) * 2.4;
            state.vrx = state.vrx * 0.7 + cornerKick * dirX;
            state.vry *= 0.74;
            state.vrz += Math.cos(state.rz) * 1.7 * dirX;
          } else {
            state.vy = 0;
            state.vx *= 0.72;
            state.vrx *= 0.7;
            state.vry *= 0.7;
            state.vrz *= 0.7;
          }
        }

        const maxX = 48;
        if (state.x > maxX) {
          state.x = maxX;
          state.vx = -Math.abs(state.vx) * 0.45;
        } else if (state.x < -maxX) {
          state.x = -maxX;
          state.vx = Math.abs(state.vx) * 0.45;
        }

        state.rx += state.vrx * dt;
        state.ry += state.vry * dt;
        state.rz += state.vrz * dt;

        if (now - state.lastScramble > 65) {
          state.lastScramble = now;
          let soma = 0;
          for (let i = 0; i < count; i += 1) {
            soma += Math.floor(Math.random() * facesCount) + 1;
          }
          state.displayNum = soma + mod;
        }
      } else {
        // Fase 2: Parado na mesa exibindo o número final pelo mesmo tempo (DURATION_MS)
        if (!state.settledPose) {
          state.settledPose = {
            x: 0,
            y: floorY - radius * 0.72,
            rx: 0.28,
            ry: -0.34,
            rz: 0,
          };
        }
        state.x = state.settledPose.x;
        state.y = state.settledPose.y;
        state.rx = state.settledPose.rx;
        state.ry = state.settledPose.ry;
        state.rz = state.settledPose.rz;
        state.displayNum = finalTotal;
      }

      ctx.clearRect(0, 0, width, height);

      const centerX = width / 2 + state.x;
      const alturaAcimaMesa = Math.max(0, floorY - radius * 0.72 - state.y);
      const escalaSombra = Math.max(0.35, 1 - alturaAcimaMesa / 140);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        floorY + 6,
        radius * 0.92 * escalaSombra,
        9 * escalaSombra,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(5, 3, 12, ${0.62 * escalaSombra + 0.12})`;
      ctx.fill();
      ctx.restore();

      const fov = 260;
      const projVerts = geom.vertices.map((v) => {
        const [vx, vy, vz] = rotacionarPonto(v, state.rx, state.ry, state.rz);
        const zScaled = vz * radius;
        const scale = fov / (fov - zScaled);
        return {
          sx: centerX + vx * radius * scale,
          sy: state.y + vy * radius * scale,
          z: zScaled,
          nx: vx,
          ny: vy,
          nz: vz,
        };
      });

      const facesOrdenadas = geom.faces
        .map((indices) => {
          const pts = indices.map((i) => projVerts[i]);
          const avgZ = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
          const avgNz = pts.reduce((acc, p) => acc + p.nz, 0) / pts.length;
          const avgNy = pts.reduce((acc, p) => acc + p.ny, 0) / pts.length;
          return { pts, avgZ, avgNz, avgNy };
        })
        .sort((a, b) => a.avgZ - b.avgZ);

      const baseCor = isNat20
        ? [74, 222, 128]
        : isNat1
          ? [229, 100, 107]
          : [201, 162, 75];

      const bordaCor = isNat20
        ? 'rgba(187, 247, 208, 0.9)'
        : isNat1
          ? 'rgba(254, 202, 202, 0.85)'
          : 'rgba(255, 226, 152, 0.85)';

      for (const face of facesOrdenadas) {
        if (face.pts.length < 3) continue;
        const luz = Math.max(0.18, Math.min(1, 0.55 - face.avgNy * 0.35 + face.avgNz * 0.25));
        const r = Math.round(32 + baseCor[0] * 0.22 * luz);
        const g = Math.round(24 + baseCor[1] * 0.22 * luz);
        const b = Math.round(52 + baseCor[2] * 0.22 * luz);

        ctx.beginPath();
        ctx.moveTo(face.pts[0].sx, face.pts[0].sy);
        for (let i = 1; i < face.pts.length; i += 1) {
          ctx.lineTo(face.pts[i].sx, face.pts[i].sy);
        }
        ctx.closePath();

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${geom.isSphere ? 0.72 : 0.94})`;
        ctx.fill();

        ctx.lineWidth = geom.isSphere ? 0.9 : 1.65;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = bordaCor;
        ctx.stroke();
      }

      if (geom.isSphere) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, state.y, radius * 1.03, 0, Math.PI * 2);
        ctx.strokeStyle = bordaCor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 9, 20, 0.92)';
      ctx.strokeText(String(state.displayNum), centerX, state.y + 1);
      ctx.fillStyle = isNat20 ? '#4ade80' : isNat1 ? '#e5646b' : '#f5dfa0';
      ctx.fillText(String(state.displayNum), centerX, state.y + 1);
      ctx.restore();

      rafId = requestAnimationFrame(desenharCena);
    }

    rafId = requestAnimationFrame(desenharCena);
    return () => cancelAnimationFrame(rafId);
  }, [activeRoll]);

  if (!activeRoll || uiPhase === 'idle') return null;

  const { rollData, userName } = activeRoll;
  const critClass = uiPhase !== 'rolling' ? obterDestaqueD20(rollData) : '';

  return (
    <div className={`dice-overlay phase-${uiPhase}`} aria-hidden="true">
      <div className={`dice-3d-wrap phase-${uiPhase} ${critClass}`}>
        <canvas ref={canvasRef} className="dice-3d-canvas" width={260} height={210} />

        <div className={`dice-throw-caption ${uiPhase !== 'rolling' ? 'is-visible' : 'is-rolling'}`}>
          <span className="dice-stage-user">{userName}</span>
          <span className="dice-stage-expr">
            {rollData.label ? `${rollData.label} · ${rollData.expression}` : rollData.expression}
          </span>
          {uiPhase !== 'rolling' && Array.isArray(rollData.rolls) && (
            <span className="dice-stage-rolls">[{rollData.rolls.join(', ')}]</span>
          )}
        </div>
      </div>
    </div>
  );
}