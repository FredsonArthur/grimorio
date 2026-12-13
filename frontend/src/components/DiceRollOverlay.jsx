import { useEffect, useRef, useState } from 'react';

function obterDestaqueD20(rollData) {
  if (!rollData || rollData.dice !== 20 || !Array.isArray(rollData.rolls)) return '';
  if (rollData.rolls.includes(20)) return 'is-nat20';
  if (rollData.rolls.includes(1)) return 'is-nat1';
  return '';
}

export default function DiceRollOverlay({ latestRoll, onRollComplete }) {
  const [activeRoll, setActiveRoll] = useState(null);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'rolling' | 'settled' | 'leaving'
  const [scrambleValue, setScrambleValue] = useState(null);
  const lastShownIdRef = useRef(null);
  const onCompleteRef = useRef(onRollComplete);

  useEffect(() => {
    onCompleteRef.current = onRollComplete;
  }, [onRollComplete]);

  useEffect(() => {
    if (!latestRoll?.id || latestRoll.type !== 'ROLL' || !latestRoll.rollData) return;
    if (lastShownIdRef.current === latestRoll.id) return;

    lastShownIdRef.current = latestRoll.id;
    const rollToShow = latestRoll;

    setActiveRoll(rollToShow);
    setPhase('rolling');

    const faces = Number(rollToShow.rollData.dice) || 20;
    const count = Math.max(1, Number(rollToShow.rollData.count) || 1);
    const mod = Number(rollToShow.rollData.modifier) || 0;

    // Embaralha valores rápidos enquanto o dado gira em pseudo-3D
    const intervalId = setInterval(() => {
      let soma = 0;
      for (let i = 0; i < count; i += 1) {
        soma += Math.floor(Math.random() * faces) + 1;
      }
      setScrambleValue(soma + mod);
    }, 55);

    // Trava no resultado real após o giro principal
    const settleTimer = setTimeout(() => {
      clearInterval(intervalId);
      setScrambleValue(rollToShow.rollData.total);
      setPhase('settled');
    }, 680);

    // Inicia saída suave
    const leaveTimer = setTimeout(() => {
      setPhase('leaving');
    }, 1850);

    // Encerra a animação e libera a mensagem no chat
    const clearTimer = setTimeout(() => {
      setActiveRoll(null);
      setPhase('idle');
      onCompleteRef.current?.(rollToShow);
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

        <div className="dice-3d-rig">
          <div
            className={`dice-die die-d${rollData.dice} ${phase === 'rolling' ? 'spinning' : 'landed'}`}
          >
            <span className="dice-die-gloss" />
            <span className="dice-die-value">{valorExibido}</span>
          </div>
          <span className={`dice-floor-shadow ${phase === 'rolling' ? 'is-elevated' : 'is-grounded'}`} />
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