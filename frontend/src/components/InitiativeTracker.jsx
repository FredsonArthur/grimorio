import { useEffect, useRef, useState } from 'react';

function formatarModificador(mod) {
  if (!mod) return '';
  return mod > 0 ? `+${mod}` : `${mod}`;
}

export default function InitiativeTracker({
  entries = [],
  activeIndex = 0,
  onNextTurn,
  onRemoveEntry,
  onClearAll,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="initiative-panel" ref={panelRef}>
      <div className="initiative-header">
        <button
          type="button"
          className={`tool initiative-toggle ${isOpen ? 'active' : ''}`}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span>Turnos de Iniciativa</span>
          <small>{entries.length > 0 ? `${entries.length} na fila` : 'Vazio'}</small>
        </button>
      </div>

      {isOpen && (
        <div className="initiative-body" role="dialog" aria-label="Turnos de Iniciativa">
          <div className="initiative-popover-header">
            <strong>Turnos de Iniciativa</strong>
            <button
              type="button"
              className="dice-popover-close"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar menu de turnos de iniciativa"
            >
              ×
            </button>
          </div>

          {entries.length === 0 ? (
            <p className="hint initiative-empty">
              Abra uma ficha de jogador ou NPC e clique em <strong>Iniciativa</strong> para enviar o cálculo à grade.
            </p>
          ) : (
            <>
              <div className="initiative-grid" role="table" aria-label="Ordem de Iniciativa">
                <div className="initiative-grid-head" role="row">
                  <span role="columnheader">#</span>
                  <span role="columnheader">Combatente</span>
                  <span role="columnheader" className="num-col">Init</span>
                  <span role="columnheader" aria-label="Ações" />
                </div>

                {entries.map((entry, idx) => {
                  const isCurrent = idx === activeIndex;
                  const modStr = formatarModificador(entry.modifier);
                  const isNpc = entry.kind === 'npc' || entry.kind === 'monster';

                  return (
                    <div
                      key={entry.sheetId}
                      role="row"
                      className={`initiative-row ${isCurrent ? 'is-active' : ''}`}
                    >
                      <span role="cell" className="init-rank">
                        {isCurrent ? '▶' : idx + 1}
                      </span>

                      <div role="cell" className="init-combatant">
                        <span className="init-name" title={entry.name}>
                          {entry.name}
                        </span>
                        <span className="init-meta">
                          {isNpc ? 'NPC' : 'Jogador'} · d20 ({entry.d20})
                          {modStr ? ` ${modStr}` : ''}
                        </span>
                      </div>

                      <span
                        role="cell"
                        className={`init-score ${entry.d20 === 20 ? 'is-nat20' : ''} ${entry.d20 === 1 ? 'is-nat1' : ''}`}
                      >
                        {entry.total}
                      </span>

                      <button
                        type="button"
                        className="init-remove"
                        title={`Remover ${entry.name}`}
                        onClick={() => onRemoveEntry?.(entry.sheetId)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="initiative-actions">
                <button
                  type="button"
                  className="btn small"
                  onClick={onNextTurn}
                  disabled={entries.length < 2}
                >
                  Próximo turno
                </button>
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={onClearAll}
                >
                  Limpar
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}