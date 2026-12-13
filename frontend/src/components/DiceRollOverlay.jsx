import { useEffect, useRef, useState } from 'react';

function obterDestaqueD20(rollData) {
  if (!rollData || rollData.dice !== 20 || !Array.isArray(rollData.rolls)) return '';
  if (rollData.rolls.includes(20)) return 'is-nat20';
  if (rollData.rolls.includes(1)) return 'is-nat1';
  return '';
}

export default function DiceRollOverlay({ latestRoll }) {
  const [activeRoll, setActiveRoll] = useState(null);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'rolling' | 'settled' | 'leaving'
  const [scrambleValue, setScrambleValue] = useState(null);
  const lastShownIdRef = useRef(null);

  useEffect(() => {
    if (!latestRoll?.id || latestRoll.type !== 'ROLL' || !latestRoll.rollData) return;
    if (lastShownIdRef.current === latestRoll.id) return;

    lastShownIdRef.current = latestRoll.id;
    setActiveRoll(latestRoll);
    setPhase('rolling');

    const faces = Number(latestRoll.rollData.dice) || 20;
    const count = Math.max(1, Number(latestRoll.rollData.count) || 1);
    const mod = Number(latestRoll.rollData.modifier) || 0;

    // Embaralha valores rápidos enquanto o dado gira
    const intervalId = setInterval(() => {
      let soma = 0;
      for (let i = 0; i < count; i += 1) {
        soma += Math.floor(Math.random() * faces) + 1;
      }
      setScrambleValue(soma + mod);
    }, 55);

    // Trava no resultado real
    const settleTimer = setTimeout(() => {
      clearInterval(intervalId);
      setScrambleValue(latestRoll.rollData.total);
      setPhase('settled');
    }, 680);

    // Inicia saída suave
    const leaveTimer = setTimeout(() => {
      setPhase('leaving');
    }, 1850);

    // Limpa da tela
    const clearTimer = setTimeout(() => {
      setActiveRoll(null);
      setPhase('idle');
    }, 2200);

    return () => {
      clearInterval(intervalId);
      clearTimeout(settleTimer);
      clearTimeout(leaveTimer);
      clearTimeout(clearTimer);
    };
  }, [latestRoll]);

  if (!activeRoll || phase === 'idle') return null;

  const { rollData, userName } = activeRoll;
  const critClass = phase !== 'rolling' ? obterDestaqueD20(rollData) : '';
  const valorExibido = phase === 'rolling' && scrambleValue !== null ? scrambleValue : rollData.total;

  return (
    <div className={`dice-overlay phase-${phase}`} aria-hidden="true">
      <div className={`dice-stage ${critClass}`}>
        <span className="dice-stage-user">{userName} rolou</span>

        <div className={`dice-die die-d${rollData.dice} ${phase === 'rolling' ? 'spinning' : 'landed'}`}>
          <span className="dice-die-value">{valorExibido}</span>
        </div>

        <div className="dice-stage-meta">
          <span className="dice-stage-expr">
            {rollData.label ? `${rollData.label} · ${rollData.expression}` : rollData.expression}
          </span>
          {phase !== 'rolling' && Array.isArray(rollData.rolls) && (
            <span className="dice-stage-rolls">[{rollData.rolls.join(', ')}]</span>
          )}
        </div>
      </div>
    </div>
  );
}