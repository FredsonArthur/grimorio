import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

const horario = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function mesclarMensagens(atuais, novas) {
  if (!novas?.length) return atuais;
  const mapa = new Map(atuais.map((m) => [m.id, m]));
  for (const msg of novas) {
    if (!msg?.id) continue;
    mapa.set(msg.id, { ...mapa.get(msg.id), ...msg });
  }
  return Array.from(mapa.values());
}

function interpretarComandoRolagem(texto) {
  const match = texto.match(/^\/(?:r|roll)\s+(.+)$/i);
  if (!match) return null;

  const resto = match[1].trim();
  if (!resto) {
    return { error: 'Informe uma expressão após /r (ex.: /r 1d20+5 ataque ou /r 2d6).' };
  }

  const partes = resto.match(/^([+-]?\d*\s*d\s*(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d+)?)(?:\s+(.+))?$/i);
  if (partes) {
    return {
      payload: {
        expr: partes[1].replace(/\s+/g, ''),
        label: partes[2]?.trim() || undefined,
      },
    };
  }

  return { payload: { expr: resto } };
}

function analisarCriticoD20(rollData) {
  if (!rollData || rollData.dice !== 20 || !Array.isArray(rollData.rolls)) {
    return { temNat20: false, temNat1: false };
  }
  return {
    temNat20: rollData.rolls.includes(20),
    temNat1: rollData.rolls.includes(1),
  };
}

export default function ChatPanel({
  roomId,
  socket,
  currentUserId,
  active,
  externalMessage,
  releasedRoll,
  onNewRoll,
}) {
  const [messages, setMessages] = useState([]);
  const [heldRolls, setHeldRolls] = useState([]);
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const lastIdRef = useRef(null);
  const loadedRoomRef = useRef(null);
  const seenIdsRef = useRef(new Set());
  const queuedForAnimIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);

  useEffect(() => {
    lastIdRef.current = messages.length > 0 ? messages[messages.length - 1].id : null;
  }, [messages]);

  const processarChegada = useCallback(
    (incomingList) => {
      if (!incomingList?.length) return;

      if (!initialLoadDoneRef.current) {
        for (const m of incomingList) {
          if (m?.id) seenIdsRef.current.add(m.id);
        }
        setMessages((list) => mesclarMensagens(list, incomingList));
        return;
      }

      const normais = [];
      const novasRolagens = [];

      for (const m of incomingList) {
        if (!m?.id) continue;
        if (seenIdsRef.current.has(m.id)) continue;

        if (m.type === 'ROLL') {
          if (!queuedForAnimIdsRef.current.has(m.id)) {
            queuedForAnimIdsRef.current.add(m.id);
            novasRolagens.push(m);
          }
        } else {
          seenIdsRef.current.add(m.id);
          normais.push(m);
        }
      }

      if (normais.length > 0) {
        setMessages((list) => mesclarMensagens(list, normais));
      }

      if (novasRolagens.length > 0) {
        setHeldRolls((atuais) => mesclarMensagens(atuais, novasRolagens));
        for (const r of novasRolagens) {
          onNewRoll?.(r);
        }
      }
    },
    [onNewRoll]
  );

  // Libera no chat a rolagem cuja animação acabou de encerrar
  useEffect(() => {
    if (!releasedRoll?.id || releasedRoll.roomId !== roomId) return;

    seenIdsRef.current.add(releasedRoll.id);
    queuedForAnimIdsRef.current.delete(releasedRoll.id);

    setHeldRolls((atuais) => {
      const encontrada = atuais.find((item) => item.id === releasedRoll.id);
      const msgParaExibir = encontrada ? { ...encontrada, ...releasedRoll } : releasedRoll;
      setMessages((list) => mesclarMensagens(list, [msgParaExibir]));
      return atuais.filter((item) => item.id !== releasedRoll.id);
    });
  }, [releasedRoll, roomId]);

  useEffect(() => {
    if (!externalMessage || externalMessage.roomId !== roomId) return;
    processarChegada([externalMessage]);
  }, [externalMessage, roomId, processarChegada]);

  const buscarHistorico = useCallback(
    async ({ afterId = null } = {}) => {
      const query = afterId ? `?after=${encodeURIComponent(afterId)}` : '';
      const data = await api(`/rooms/${roomId}/messages${query}`);
      processarChegada(data.messages);
      loadedRoomRef.current = roomId;
    },
    [roomId, processarChegada]
  );

  useEffect(() => {
    let cancelado = false;
    loadedRoomRef.current = null;
    initialLoadDoneRef.current = false;
    seenIdsRef.current = new Set();
    queuedForAnimIdsRef.current = new Set();
    setMessages([]);
    setHeldRolls([]);
    setError('');

    buscarHistorico()
      .then(() => {
        if (!cancelado) initialLoadDoneRef.current = true;
      })
      .catch((err) => {
        if (!cancelado) setError(err.message);
      });

    return () => {
      cancelado = true;
    };
  }, [roomId, buscarHistorico]);

  useEffect(() => {
    if (!socket) return;

    const join = () => {
      socket.emit('room:join', roomId, async (res) => {
        if (res?.ok) {
          setConnected(true);
          setError('');

          if (loadedRoomRef.current === roomId) {
            try {
              await buscarHistorico({ afterId: lastIdRef.current });
            } catch (err) {
              setError(err.message || 'Não foi possível sincronizar as mensagens recentes');
            }
          }
        } else {
          setError(res?.error || 'Não foi possível entrar no chat');
        }
      });
    };

    const onMessage = (payload) => {
      const msg = payload?.message ?? payload;
      if (!msg || msg.roomId !== roomId) return;
      processarChegada([msg]);
    };

    const onDisconnect = () => setConnected(false);

    const onConnectError = (err) => {
      setConnected(false);
      setError(err.message === 'Não autenticado' ? 'Faça login novamente para usar o chat' : 'Sem conexão com o chat');
    };

    socket.on('connect', join);
    socket.on('chat:message', onMessage);
    socket.on('message:new', onMessage);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('chat:message', onMessage);
      socket.off('message:new', onMessage);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, [socket, roomId, buscarHistorico, processarChegada]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, active]);

  async function executarRolagem(payload) {
    if (rolling) return;
    setRolling(true);
    setError('');

    try {
      const data = await api(`/rooms/${roomId}/messages/rolls`, {
        method: 'POST',
        body: payload,
      });
      if (data?.message) {
        processarChegada([data.message]);
      }
      setText('');
    } catch (err) {
      setError(err.message || 'Não foi possível rolar os dados');
    } finally {
      setRolling(false);
    }
  }

  function send(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending || rolling) return;

    const comando = interpretarComandoRolagem(content);
    if (comando) {
      if (comando.error) {
        setError(comando.error);
        return;
      }
      executarRolagem(comando.payload);
      return;
    }

    if (!socket?.connected) return;

    setSending(true);
    setError('');

    socket.emit('chat:send', { roomId, content }, (res) => {
      setSending(false);
      if (!res?.ok) {
        setError(res?.error || 'Não foi possível enviar a mensagem');
        setText((atual) => (atual.trim() ? atual : content));
        return;
      }
      setText('');
    });
  }

  function renderConteudoMensagem(m) {
    if (m.type === 'ROLL' && m.rollData) {
      const { dice, expression, rolls, modifier: mod, total, label } = m.rollData;
      const temMod = typeof mod === 'number' && mod !== 0;
      const modTexto = mod > 0 ? `+${mod}` : `${mod}`;
      const isD20 = dice === 20 && Array.isArray(rolls);
      const { temNat20, temNat1 } = analisarCriticoD20(m.rollData);

      return (
        <div className="roll-card">
          <div className="roll-header">
            <span className="roll-expr">{label ? `${label} · ${expression}` : expression}</span>
            <strong
              className={`roll-total ${temNat20 ? 'is-nat20' : ''} ${!temNat20 && temNat1 ? 'is-nat1' : ''}`}
            >
              {total}
            </strong>
          </div>

          <div className="roll-breakdown">
            <span className="roll-dice-list">
              [
              {Array.isArray(rolls) &&
                rolls.map((valor, idx) => {
                  const classeDado =
                    isD20 && valor === 20
                      ? 'die-nat20'
                      : isD20 && valor === 1
                        ? 'die-nat1'
                        : '';
                  return (
                    <span key={idx}>
                      {idx > 0 && ', '}
                      <span className={classeDado}>{valor}</span>
                    </span>
                  );
                })}
              ]
            </span>

            {temMod && <span className="roll-mod">mod {modTexto}</span>}
            {temNat20 && <span className="roll-badge nat20">20 Natural</span>}
            {temNat1 && <span className="roll-badge nat1">1 Natural</span>}
          </div>
        </div>
      );
    }

    return <p className="prewrap">{m.content}</p>;
  }

  return (
    <div className="chat">
      <div className="chat-status muted">{connected ? 'Conectado' : 'Conectando...'}</div>
      {error && <p className="error chat-error">{error}</p>}

      <div className="chat-list" ref={listRef}>
        {messages.length === 0 && heldRolls.length === 0 && (
          <p className="muted">Nenhuma mensagem ainda. Diga olá ou role um dado!</p>
        )}
        {messages.map((m) => {
          const { temNat20, temNat1 } = m.type === 'ROLL' ? analisarCriticoD20(m.rollData) : {};
          const critClass = temNat20 ? 'is-nat20' : temNat1 ? 'is-nat1' : '';

          return (
            <div
              key={m.id}
              className={`chat-msg ${m.userId === currentUserId ? 'mine' : ''} ${m.type === 'ROLL' ? 'is-roll' : ''} ${critClass}`}
            >
              <div className="chat-meta">
                <strong>{m.userName}</strong>
                <small className="muted">{horario(m.createdAt)}</small>
              </div>
              {renderConteudoMensagem(m)}
            </div>
          );
        })}
      </div>

      {heldRolls.length > 0 && (
        <div className="chat-roll-pending muted">
          Rolando {heldRolls[0].rollData?.expression || 'dado'}...
        </div>
      )}

      <form className="chat-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem ou /r 1d20+5"
          maxLength={1000}
          disabled={sending || rolling || (!text.trim().startsWith('/') && !connected)}
        />
        <button disabled={sending || rolling || !text.trim() || (!text.trim().startsWith('/') && !connected)}>
          {sending || rolling ? 'Enviando...' : 'Enviar'}
        </button>
      </form>
    </div>
  );
}