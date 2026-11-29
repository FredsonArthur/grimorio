import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

const horario = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function mesclarMensagens(atuais, novas) {
  if (!novas?.length) return atuais;
  const mapa = new Map(atuais.map((m) => [m.id, m]));
  for (const msg of novas) {
    mapa.set(msg.id, msg);
  }
  return Array.from(mapa.values());
}

export default function ChatPanel({ roomId, socket, currentUserId, active }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const lastIdRef = useRef(null);
  const loadedRoomRef = useRef(null);

  useEffect(() => {
    lastIdRef.current = messages.length > 0 ? messages[messages.length - 1].id : null;
  }, [messages]);

  const buscarHistorico = useCallback(
    async ({ afterId = null } = {}) => {
      const query = afterId ? `?after=${encodeURIComponent(afterId)}` : '';
      const data = await api(`/rooms/${roomId}/messages${query}`);
      setMessages((current) => mesclarMensagens(current, data.messages));
      loadedRoomRef.current = roomId;
    },
    [roomId]
  );

  // Histórico inicial ao entrar na sala
  useEffect(() => {
    let cancelado = false;
    loadedRoomRef.current = null;
    setMessages([]);
    setError('');

    buscarHistorico()
      .catch((err) => {
        if (!cancelado) setError(err.message);
      });

    return () => {
      cancelado = true;
    };
  }, [roomId, buscarHistorico]);

  // Mensagens ao vivo e recuperação após reconexão
  useEffect(() => {
    if (!socket) return;

    const join = () => {
      socket.emit('room:join', roomId, async (res) => {
        if (res?.ok) {
          setConnected(true);
          setError('');

          // Se já houve carga inicial, busca o que pode ter ficado para trás durante a queda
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

    const onMessage = (msg) => {
      if (msg.roomId !== roomId) return;
      setMessages((list) => mesclarMensagens(list, [msg]));
    };

    const onDisconnect = () => setConnected(false);

    const onConnectError = (err) => {
      setConnected(false);
      setError(err.message === 'Não autenticado' ? 'Faça login novamente para usar o chat' : 'Sem conexão com o chat');
    };

    socket.on('connect', join);
    socket.on('chat:message', onMessage);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('chat:message', onMessage);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, [socket, roomId, buscarHistorico]);

  // Rola para a última mensagem
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, active]);

  function send(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content || !socket?.connected || sending) return;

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

  return (
    <div className="chat">
      <div className="chat-status muted">{connected ? 'Conectado' : 'Conectando...'}</div>
      {error && <p className="error chat-error">{error}</p>}

      <div className="chat-list" ref={listRef}>
        {messages.length === 0 && <p className="muted">Nenhuma mensagem ainda. Diga olá!</p>}
        {messages.map((m) => (
          <div key={m.id} className={`chat-msg ${m.userId === currentUserId ? 'mine' : ''}`}>
            <div className="chat-meta">
              <strong>{m.userName}</strong>
              <small className="muted">{horario(m.createdAt)}</small>
            </div>
            <p className="prewrap">{m.content}</p>
          </div>
        ))}
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem"
          maxLength={1000}
          disabled={!connected || sending}
        />
        <button disabled={!connected || sending || !text.trim()}>
          {sending ? 'Enviando...' : 'Enviar'}
        </button>
      </form>
    </div>
  );
}