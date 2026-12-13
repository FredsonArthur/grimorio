import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

const DADOS = [4, 6, 8, 10, 12, 20, 100];

const TOOLS = [
  { key: 'dice', name: 'Rolagem de dados', hint: 'Role dados e mostre o resultado para todos', ready: true },
  { key: 'initiative', name: 'Iniciativa', hint: 'Ordem dos turnos do combate', ready: false },
  { key: 'tokens', name: 'Tokens', hint: 'Personagens e criaturas no mapa', ready: false },
  { key: 'maps', name: 'Mapas', hint: 'Enviar e trocar a imagem do mapa', ready: false },
  { key: 'fog', name: 'Névoa de guerra', hint: 'Esconder áreas do mapa dos jogadores', ready: false },
  { key: 'measure', name: 'Medição', hint: 'Régua e áreas de efeito', ready: false },
];

export default function ToolsSidebar({ roomId, onRollCreated }) {
  const [diceOpen, setDiceOpen] = useState(false);
  const [count, setCount] = useState(1);
  const [modifier, setModifier] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!diceOpen) return;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDiceOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setDiceOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [diceOpen]);

  async function rolarDado(dice) {
    if (rolling) return;
    setRolling(true);
    setError('');

    const qtd = Number.isFinite(Number(count)) ? Math.trunc(Number(count)) : 1;
    const mod = Number.isFinite(Number(modifier)) ? Math.trunc(Number(modifier)) : 0;

    try {
      const data = await api(`/rooms/${roomId}/messages/rolls`, {
        method: 'POST',
        body: { dice, count: qtd, modifier: mod },
      });
      onRollCreated?.(data?.message ?? null);
    } catch (err) {
      setError(err.message || 'Não foi possível rolar os dados');
    } finally {
      setRolling(false);
    }
  }

  return (
    <div className="tools" ref={containerRef}>
      <h3>Ferramentas</h3>
      <p className="hint">Selecione uma ferramenta para usar na mesa.</p>
      <ul className="tool-list">
        {TOOLS.map((tool) => {
          const isDice = tool.key === 'dice';
          return (
            <li key={tool.key} className="tool-item">
              <button
                type="button"
                className={`tool ${isDice && diceOpen ? 'active' : ''}`}
                disabled={!tool.ready}
                aria-expanded={isDice ? diceOpen : undefined}
                title={tool.hint}
                onClick={isDice ? () => setDiceOpen((aberto) => !aberto) : undefined}
              >
                <span>{tool.name}</span>
                <small>{tool.ready ? (diceOpen ? 'aberto' : 'abrir') : 'em breve'}</small>
              </button>

              {isDice && diceOpen && (
                <div className="dice-popover" role="dialog" aria-label="Rolagem rápida de dados">
                  <div className="dice-popover-header">
                    <strong>Rolar dados</strong>
                    <button
                      type="button"
                      className="dice-popover-close"
                      onClick={() => setDiceOpen(false)}
                      aria-label="Fechar janela de dados"
                    >
                      ×
                    </button>
                  </div>

                  <div className="dice-controls">
                    <label className="dice-field">
                      <span>Qtd</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                        disabled={rolling}
                      />
                    </label>
                    <label className="dice-field">
                      <span>Mod</span>
                      <input
                        type="number"
                        min={-999}
                        max={999}
                        value={modifier}
                        onChange={(e) => setModifier(e.target.value)}
                        disabled={rolling}
                      />
                    </label>
                  </div>

                  <div className="dice-buttons">
                    {DADOS.map((faces) => (
                      <button
                        key={faces}
                        type="button"
                        className="ghost dice-btn"
                        onClick={() => rolarDado(faces)}
                        disabled={rolling}
                        title={`Rolar ${count || 1}d${faces}`}
                      >
                        d{faces}
                      </button>
                    ))}
                  </div>

                  {error && <p className="error dice-popover-error">{error}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}