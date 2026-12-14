import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import { conectarSocket } from '../socket';
import MapBoard from '../components/MapBoard';
import DiceRollOverlay from '../components/DiceRollOverlay';
import ToolsSidebar from '../components/ToolsSidebar';
import InitiativeTracker from '../components/InitiativeTracker';
import ChatPanel from '../components/ChatPanel';
import SheetsPanel from '../components/SheetsPanel';
import Drawer from '../components/Drawer';
import CharacterSheet from '../components/CharacterSheet';
import NewCharacterPanel from '../components/NewCharacterPanel';
import { inserirOrdenadoIniciativa } from '../utils/initiative';

export default function Mesa() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [socket, setSocket] = useState(null);
  const [tab, setTab] = useState('chat');
  const [drawer, setDrawer] = useState(null); // { kind: 'sheet', id } | { kind: 'new', type }
  const [refreshKey, setRefreshKey] = useState(0);
  const [externalMessage, setExternalMessage] = useState(null);
  const [latestRoll, setLatestRoll] = useState(null);
  const [releasedRoll, setReleasedRoll] = useState(null);

  // Estado da grade lateral de Turnos de Iniciativa
  const [initiativeList, setInitiativeList] = useState([]);
  const [activeTurnIndex, setActiveTurnIndex] = useState(0);

  useEffect(() => {
    setRoom(null);
    setError('');
    setExternalMessage(null);
    setLatestRoll(null);
    setReleasedRoll(null);
    setInitiativeList([]);
    setActiveTurnIndex(0);
    api(`/rooms/${id}`)
      .then((data) => setRoom(data.room))
      .catch((err) => setError(err.message));
  }, [id]);

  // Uma conexão em tempo real enquanto a mesa estiver aberta
  useEffect(() => {
    const s = conectarSocket();
    setSocket(s);
    return () => s.disconnect();
  }, []);

  const aplicarEntradaIniciativa = useCallback((entrada) => {
    setInitiativeList((prev) => {
      const currentActiveSheetId = prev[activeTurnIndex]?.sheetId;
      const ordenada = inserirOrdenadoIniciativa(prev, entrada);

      if (currentActiveSheetId) {
        const novoIndice = ordenada.findIndex((item) => item.sheetId === currentActiveSheetId);
        if (novoIndice !== -1) {
          setActiveTurnIndex(novoIndice);
        }
      }

      return ordenada;
    });
  }, [activeTurnIndex]);

  useEffect(() => {
    if (!socket) return;

    const onRoomClosed = (payload) => {
      if (payload?.roomId === id) {
        navigate('/', { replace: true });
      }
    };

    const onInitiativeUpdate = (payload) => {
      if (payload?.roomId === id && payload?.entry) {
        aplicarEntradaIniciativa(payload.entry);
      }
    };

    const onInitiativeTurn = (payload) => {
      if (payload?.roomId === id && typeof payload?.activeIndex === 'number') {
        setActiveTurnIndex(payload.activeIndex);
      }
    };

    const onInitiativeRemove = (payload) => {
      if (payload?.roomId === id && payload?.sheetId) {
        setInitiativeList((prev) => {
          const next = prev.filter((item) => item.sheetId !== payload.sheetId);
          setActiveTurnIndex((idx) => (next.length === 0 ? 0 : Math.min(idx, next.length - 1)));
          return next;
        });
      }
    };

    const onInitiativeClear = (payload) => {
      if (payload?.roomId === id) {
        setInitiativeList([]);
        setActiveTurnIndex(0);
      }
    };

    socket.on('room:deleted', onRoomClosed);
    socket.on('room:left', onRoomClosed);
    socket.on('initiative:update', onInitiativeUpdate);
    socket.on('initiative:turn', onInitiativeTurn);
    socket.on('initiative:remove', onInitiativeRemove);
    socket.on('initiative:clear', onInitiativeClear);

    return () => {
      socket.off('room:deleted', onRoomClosed);
      socket.off('room:left', onRoomClosed);
      socket.off('initiative:update', onInitiativeUpdate);
      socket.off('initiative:turn', onInitiativeTurn);
      socket.off('initiative:remove', onInitiativeRemove);
      socket.off('initiative:clear', onInitiativeClear);
    };
  }, [socket, id, navigate, aplicarEntradaIniciativa]);

  const handleRollComplete = useCallback((completedRoll) => {
    setReleasedRoll(completedRoll);
  }, []);

  const handleRollInitiative = useCallback(
    (entrada) => {
      aplicarEntradaIniciativa(entrada);
      socket?.emit('initiative:update', { roomId: id, entry: entrada });
    },
    [aplicarEntradaIniciativa, socket, id]
  );

  const handleNextTurn = useCallback(() => {
    setActiveTurnIndex((prev) => {
      if (initiativeList.length === 0) return 0;
      const next = (prev + 1) % initiativeList.length;
      socket?.emit('initiative:turn', { roomId: id, activeIndex: next });
      return next;
    });
  }, [initiativeList.length, socket, id]);

  const handleRemoveInitiative = useCallback(
    (sheetId) => {
      setInitiativeList((prev) => {
        const next = prev.filter((item) => item.sheetId !== sheetId);
        setActiveTurnIndex((idx) => (next.length === 0 ? 0 : Math.min(idx, next.length - 1)));
        return next;
      });
      socket?.emit('initiative:remove', { roomId: id, sheetId });
    },
    [socket, id]
  );

  const handleClearInitiative = useCallback(() => {
    setInitiativeList([]);
    setActiveTurnIndex(0);
    socket?.emit('initiative:clear', { roomId: id });
  }, [socket, id]);

  if (error) {
    return (
      <main className="content">
        <p className="error">{error}</p>
        <Link to="/">Voltar para minhas salas</Link>
      </main>
    );
  }
  if (!room) return <p className="center">Carregando...</p>;

  const isMaster = room.role === 'MASTER';
  const refresh = () => setRefreshKey((k) => k + 1);

  const drawerTitle =
    drawer?.kind === 'new'
      ? drawer.type === 'PLAYER'
        ? 'Nova ficha de jogador'
        : 'Nova ficha de NPC'
      : 'Ficha';

  function handleRollCreated(message) {
    setTab('chat');
    if (message) {
      setExternalMessage(message);
    }
  }

  return (
    <div className="mesa">
      <header className="mesa-topbar">
        <Link to="/">← Salas</Link>
        <strong>{room.name}</strong>
        <Link className="btn ghost small" to={`/salas/${id}`}>Configurações</Link>
      </header>

      <div className="mesa-body">
        <aside className="mesa-left">
          <ToolsSidebar roomId={id} onRollCreated={handleRollCreated} />
          <InitiativeTracker
            entries={initiativeList}
            activeIndex={activeTurnIndex}
            onNextTurn={handleNextTurn}
            onRemoveEntry={handleRemoveInitiative}
            onClearAll={handleClearInitiative}
          />
        </aside>

        <main className="mesa-center">
          <MapBoard />
          <DiceRollOverlay latestRoll={latestRoll} onRollComplete={handleRollComplete} />
        </main>

        <aside className="mesa-right">
          <div className="tabs" role="tablist">
            <button
              role="tab"
              aria-selected={tab === 'chat'}
              className={`tab ${tab === 'chat' ? 'active' : ''}`}
              onClick={() => setTab('chat')}
            >
              Chat
            </button>
            <button
              role="tab"
              aria-selected={tab === 'fichas'}
              className={`tab ${tab === 'fichas' ? 'active' : ''}`}
              onClick={() => setTab('fichas')}
            >
              Fichas
            </button>
          </div>

          <div className="tab-panel flush" hidden={tab !== 'chat'}>
            <ChatPanel
              roomId={id}
              socket={socket}
              currentUserId={user.id}
              active={tab === 'chat'}
              externalMessage={externalMessage}
              releasedRoll={releasedRoll}
              onNewRoll={setLatestRoll}
            />
          </div>

          <div className="tab-panel" hidden={tab !== 'fichas'}>
            <SheetsPanel
              roomId={id}
              socket={socket}
              isMaster={isMaster}
              refreshKey={refreshKey}
              onOpen={(characterId) => setDrawer({ kind: 'sheet', id: characterId })}
              onNew={(type) => setDrawer({ kind: 'new', type })}
            />
          </div>
        </aside>
      </div>

      {drawer && (
        <Drawer title={drawerTitle} onClose={() => setDrawer(null)}>
          {drawer.kind === 'new' ? (
            <NewCharacterPanel
              roomId={id}
              room={room}
              type={drawer.type}
              onSwitchType={(type) => setDrawer({ kind: 'new', type })}
              onCreated={(character) => {
                refresh();
                setDrawer({ kind: 'sheet', id: character.id });
              }}
              onCancel={() => setDrawer(null)}
            />
          ) : (
            <CharacterSheet
              key={drawer.id}
              roomId={id}
              room={room}
              socket={socket}
              characterId={drawer.id}
              onChanged={refresh}
              onClose={() => setDrawer(null)}
              onRollInitiative={handleRollInitiative}
            />
          )}
        </Drawer>
      )}
    </div>
  );
}