import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 1650; // Tempo da rolagem ricocheteando pela tela inteira
const HOLD_MS = 1650;     // Mesmo tempo exibindo o resultado exatamente onde o dado parou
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

function criarIcosaedro() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const maxLen = Math.hypot(1, phi);
  const vertices = rawVerts.map(([x, y, z]) => [x / maxLen, y / maxLen, z / maxLen]);
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { vertices, faces };
}

// Dodecaedro fechado construído como dual exato do icosaedro (12 faces pentagonais)
function criarDodecaedro() {
  const ico = criarIcosaedro();

  // Cada um dos 20 triângulos do icosaedro gera 1 vértice do dodecaedro (centro normalizado)
  const rawVerts = ico.faces.map(([a, b, c]) => {
    const va = ico.vertices[a];
    const vb = ico.vertices[b];
    const vc = ico.vertices[c];
    const cx = (va[0] + vb[0] + vc[0]) / 3;
    const cy = (va[1] + vb[1] + vc[1]) / 3;
    const cz = (va[2] + vb[2] + vc[2]) / 3;
    const len = Math.hypot(cx, cy, cz) || 1;
    return [cx / len, cy / len, cz / len];
  });

  // Cada um dos 12 vértices do icosaedro gera 1 face pentagonal fechada
  const faces = ico.vertices.map((normal, vIdx) => {
    const [nx, ny, nz] = normal;
    // Base ortonormal tangente ao plano do pentágono
    const ref = Math.abs(ny) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let ux = ref[1] * nz - ref[2] * ny;
    let uy = ref[2] * nx - ref[0] * nz;
    let uz = ref[0] * ny - ref[1] * nx;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const vx = ny * uz - nz * uy;
    const vy = nz * ux - nx * uz;
    const vz = nx * uy - ny * ux;

    const adjFaceIndices = [];
    ico.faces.forEach((tri, fIdx) => {
      if (tri.includes(vIdx)) {
        const p = rawVerts[fIdx];
        const dx = p[0] - nx;
        const dy = p[1] - ny;
        const dz = p[2] - nz;
        const ang = Math.atan2(dx * vx + dy * vy + dz * vz, dx * ux + dy * uy + dz * uz);
        adjFaceIndices.push({ fIdx, ang });
      }
    });

    adjFaceIndices.sort((a, b) => a.ang - b.ang);
    return adjFaceIndices.map((item) => item.fIdx);
  });

  return { vertices: rawVerts, faces, isSphere: false };
}

function criarGeometriaDado(faces) {
  if (faces === 20) {
    const { vertices, faces: facesIdx } = criarIcosaedro();
    return { vertices, faces: facesIdx, isSphere: false };
  }

  if (faces === 12) {
    return criarDodecaedro();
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

function gerarArremessoAleatorio(width, height, margin, seedA, seedB, seedC) {
  const lado = Math.floor(seedA * 4);
  const posRel = 0.12 + seedB * 0.76;
  const forca = 1550 + seedC * 850;

  let x = width * 0.5;
  let y = height * 0.5;

  if (lado === 0) {
    x = margin + 4;
    y = height * posRel;
  } else if (lado === 1) {
    x = width - margin - 4;
    y = height * posRel;
  } else if (lado === 2) {
    x = width * posRel;
    y = margin + 4;
  } else {
    x = width * posRel;
    y = height - margin - 4;
  }

  const alvoX = width * (0.25 + ((seedB + seedC) % 1) * 0.5);
  const alvoY = height * (0.25 + ((seedA + seedC) % 1) * 0.5);
  const dx = alvoX - x;
  const dy = alvoY - y;
  const dist = Math.hypot(dx, dy) || 1;

  return {
    x,
    y,
    vx: (dx / dist) * forca,
    vy: (dy / dist) * forca,
  };
}

export default function DiceRollOverlay({ latestRoll, onRollComplete }) {
  const [activeRoll, setActiveRoll] = useState(null);
  const [uiPhase, setUiPhase] = useState('idle');
  const [captionPos, setCaptionPos] = useState(null);
  const canvasRef = useRef(null);
  const playedIdsRef = useRef(new Set());
  const onCompleteRef = useRef(onRollComplete);
  const finishedOnceRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onRollComplete;
  }, [onRollComplete]);

  useEffect(() => {
    if (!latestRoll?.id || latestRoll.type !== 'ROLL' || !latestRoll.rollData) return;
    if (playedIdsRef.current.has(latestRoll.id)) return;

    playedIdsRef.current.add(latestRoll.id);
    finishedOnceRef.current = false;

    const rollToShow = latestRoll;
    setActiveRoll(rollToShow);
    setCaptionPos(null);
    setUiPhase('rolling');

    const tShow = setTimeout(() => {
      setUiPhase('showing');
    }, DURATION_MS);

    const tLeave = setTimeout(() => {
      setUiPhase('leaving');
    }, DURATION_MS + HOLD_MS);

    const tEnd = setTimeout(() => {
      setActiveRoll(null);
      setCaptionPos(null);
      setUiPhase('idle');
      if (!finishedOnceRef.current) {
        finishedOnceRef.current = true;
        onCompleteRef.current?.(rollToShow);
      }
    }, DURATION_MS + HOLD_MS + LEAVE_MS);

    return () => {
      clearTimeout(tShow);
      clearTimeout(tLeave);
      clearTimeout(tEnd);
    };
  }, [latestRoll]);

  useEffect(() => {
    if (!activeRoll) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function ajustarTamanhoCanvas() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }

    let { w: width, h: height } = ajustarTamanhoCanvas();
    const onResize = () => {
      const dims = ajustarTamanhoCanvas();
      width = dims.w;
      height = dims.h;
    };
    window.addEventListener('resize', onResize);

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
    const baseRadius = 38;
    const wallMargin = baseRadius + 14;

    const gravityZ = 1850;
    const bounceZRestitution = 0.56;
    const wallRestitution = 0.78;
    const tableDrag = 0.982;

    const seedA = hashSeed(activeRoll.id);
    const seedB = hashSeed(`${activeRoll.id}-b`);
    const seedC = hashSeed(`${activeRoll.id}-c`);

    const launch = gerarArremessoAleatorio(width, height, wallMargin, seedA, seedB, seedC);

    const state = {
      x: launch.x,
      y: launch.y,
      vx: launch.vx,
      vy: launch.vy,
      z: 65 + seedC * 55,
      vz: 140 + seedA * 180,
      rx: seedA * Math.PI * 2,
      ry: seedB * Math.PI * 2,
      rz: seedC * Math.PI * 2,
      vrx: (9 + seedA * 7) * (seedB > 0.5 ? 1 : -1),
      vry: (10 + seedB * 7) * (seedC > 0.5 ? 1 : -1),
      vrz: (7 + seedC * 6) * (seedA > 0.5 ? 1 : -1),
      displayNum: Math.floor(Math.random() * facesCount) + 1,
      lastScramble: 0,
      stopped: false,
      captionReported: false,
    };

    let rafId;
    let lastTime = performance.now();
    const startTime = lastTime;

    function desenharCena(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;
      const elapsed = now - startTime;

      const minX = wallMargin;
      const maxX = Math.max(minX + 10, width - wallMargin);
      const minY = wallMargin;
      const maxY = Math.max(minY + 10, height - wallMargin);

      if (elapsed < DURATION_MS && !state.stopped) {
        const progress = elapsed / DURATION_MS;
        const dampingFactor = progress > 0.72 ? Math.pow(0.89, dt * 60) : Math.pow(tableDrag, dt * 60);

        state.x += state.vx * dt;
        state.y += state.vy * dt;
        state.vx *= dampingFactor;
        state.vy *= dampingFactor;

        let bateuBorda = false;
        if (state.x <= minX) {
          state.x = minX;
          state.vx = Math.abs(state.vx) * wallRestitution;
          bateuBorda = true;
        } else if (state.x >= maxX) {
          state.x = maxX;
          state.vx = -Math.abs(state.vx) * wallRestitution;
          bateuBorda = true;
        }

        if (state.y <= minY) {
          state.y = minY;
          state.vy = Math.abs(state.vy) * wallRestitution;
          bateuBorda = true;
        } else if (state.y >= maxY) {
          state.y = maxY;
          state.vy = -Math.abs(state.vy) * wallRestitution;
          bateuBorda = true;
        }

        if (bateuBorda) {
          state.vrx = -state.vrx * 0.85 + Math.sin(state.ry) * 4.5;
          state.vry = -state.vry * 0.85 + Math.cos(state.rx) * 4.5;
          state.vrz += (state.vx > 0 ? 1 : -1) * 3.2;
          if (state.z < 12) {
            state.vz = Math.max(state.vz, 130);
          }
        }

        state.vz -= gravityZ * dt;
        state.z += state.vz * dt;

        if (state.z <= 0) {
          state.z = 0;
          if (Math.abs(state.vz) > 45) {
            state.vz = -state.vz * bounceZRestitution;
            state.vx *= 0.91;
            state.vy *= 0.91;
            state.vrx = state.vrx * 0.82 + Math.sin(state.rx * 2) * 3.0;
            state.vry = state.vry * 0.82 + Math.cos(state.ry * 2) * 3.0;
          } else {
            state.vz = 0;
          }
        }

        const speed2D = Math.hypot(state.vx, state.vy);
        const spinScale = progress > 0.78 ? Math.max(0, 1 - (progress - 0.78) / 0.22) : 1;
        state.rx += (state.vrx + state.vy * 0.008) * dt * spinScale;
        state.ry += (state.vry - state.vx * 0.008) * dt * spinScale;
        state.rz += state.vrz * dt * spinScale;

        if (now - state.lastScramble > 60) {
          state.lastScramble = now;
          let soma = 0;
          for (let i = 0; i < count; i += 1) {
            soma += Math.floor(Math.random() * facesCount) + 1;
          }
          state.displayNum = soma + mod;
        }

        if (speed2D < 18 && state.z === 0 && progress > 0.65) {
          state.stopped = true;
        }
      } else {
        state.stopped = true;
        state.z = 0;
        state.vx = 0;
        state.vy = 0;
        state.displayNum = finalTotal;

        if (!state.captionReported) {
          state.captionReported = true;
          setCaptionPos({
            x: Math.min(Math.max(state.x, 120), width - 120),
            y: Math.min(state.y + baseRadius + 16, height - 74),
          });
        }
      }

      ctx.clearRect(0, 0, width, height);

      const alturaRatio = Math.min(1, state.z / 160);
      const radius = baseRadius * (1 + alturaRatio * 0.34);
      const renderX = state.x;
      const renderY = state.y - state.z * 0.35;

      const shadowScale = Math.max(0.45, 1 - alturaRatio * 0.42);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        state.x + alturaRatio * 14,
        state.y + baseRadius * 0.78 + alturaRatio * 18,
        baseRadius * 0.92 * shadowScale,
        baseRadius * 0.48 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(5, 3, 12, ${0.55 * shadowScale + 0.14})`;
      ctx.fill();
      ctx.restore();

      const fov = 260;
      const projVerts = geom.vertices.map((v) => {
        const [vx, vy, vz] = rotacionarPonto(v, state.rx, state.ry, state.rz);
        const zScaled = vz * radius;
        const scale = fov / (fov - zScaled);
        return {
          sx: renderX + vx * radius * scale,
          sy: renderY + vy * radius * scale,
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
        ? 'rgba(187, 247, 208, 0.92)'
        : isNat1
          ? 'rgba(254, 202, 202, 0.88)'
          : 'rgba(255, 226, 152, 0.88)';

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
        ctx.arc(renderX, renderY, radius * 1.03, 0, Math.PI * 2);
        ctx.strokeStyle = bordaCor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.font = `bold ${Math.round(26 * (1 + alturaRatio * 0.25))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 9, 20, 0.92)';
      ctx.strokeText(String(state.displayNum), renderX, renderY + 1);
      ctx.fillStyle = isNat20 ? '#4ade80' : isNat1 ? '#e5646b' : '#f5dfa0';
      ctx.fillText(String(state.displayNum), renderX, renderY + 1);
      ctx.restore();

      rafId = requestAnimationFrame(desenharCena);
    }

    rafId = requestAnimationFrame(desenharCena);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [activeRoll]);

  if (!activeRoll || uiPhase === 'idle') return null;

  const { rollData, userName } = activeRoll;
  const critClass = uiPhase !== 'rolling' ? obterDestaqueD20(rollData) : '';

  return (
    <div className={`dice-overlay phase-${uiPhase} ${critClass}`} aria-hidden="true">
      <canvas ref={canvasRef} className="dice-3d-canvas" />

      {captionPos && (
        <div
          className={`dice-throw-caption is-visible phase-${uiPhase}`}
          style={{
            left: `${captionPos.x}px`,
            top: `${captionPos.y}px`,
          }}
        >
          <span className="dice-stage-user">{userName}</span>
          <span className="dice-stage-expr">
            {rollData.label ? `${rollData.label} · ${rollData.expression}` : rollData.expression}
          </span>
          {Array.isArray(rollData.rolls) && (
            <span className="dice-stage-rolls">[{rollData.rolls.join(', ')}]</span>
          )}
        </div>
      )}
    </div>
  );
}