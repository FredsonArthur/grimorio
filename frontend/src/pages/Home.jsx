import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import { SYSTEMS, CAMPAIGN_TYPES } from '../roomOptions';

export default function Home() {
  const { user, logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    // Se a pessoa chegou por um link de convite sem estar logada, volta para ele
    const pending = sessionStorage.getItem('pendingInvite');
    if (pending) {
      navigate(`/entrar/${pending}`, { replace: true });
      return;
    }

    api('/rooms')
      .then((data) => setRooms(data.rooms))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate]);

  function openDeleteBox() {
    setDeletePassword('');
    setDeleteConfirmText('');
    setDeleteError('');
    setShowDeleteBox(true);
  }

  function closeDeleteBox() {
    if (deletingAccount) return;
    setShowDeleteBox(false);
    setDeletePassword('');
    setDeleteConfirmText('');
    setDeleteError('');
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleteError('');

    if (deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR') {
      setDeleteError('Digite EXCLUIR para confirmar a exclusão definitiva da sua conta.');
      return;
    }

    setDeletingAccount(true);
    try {
      await deleteAccount(deletePassword);
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err.details?.[0]?.mensagem || err.message);
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="home">
      <header className="topbar">
        <strong>Grimório</strong>
        <div>
          <span>{user.name}</span>
          <button className="ghost" onClick={logout}>Sair</button>
          <button className="danger" onClick={openDeleteBox}>Excluir conta</button>
        </div>
      </header>

      <main className="content">
        {showDeleteBox && (
          <section className="card">
            <h3>Excluir conta permanentemente</h3>
            <p className="muted">
              Esta ação é imediata e definitiva: sua conta será removida agora, sem prazo de recuperação.
            </p>

            {deleteError && <p className="error">{deleteError}</p>}

            <form onSubmit={handleDeleteAccount}>
              <label>
                Sua senha atual
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  disabled={deletingAccount}
                />
              </label>

              <label>
                Digite <strong>EXCLUIR</strong> para confirmar
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="EXCLUIR"
                  required
                  disabled={deletingAccount}
                />
              </label>

              <div className="actions">
                <button type="submit" className="danger" disabled={deletingAccount}>
                  {deletingAccount ? 'Excluindo conta...' : 'Confirmar exclusão'}
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={closeDeleteBox}
                  disabled={deletingAccount}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </section>
        )}

        <div className="row">
          <h2>Minhas salas</h2>
          <Link to="/salas/nova" className="btn">Nova sala</Link>
        </div>

        {error && <p className="error">{error}</p>}
        {loading && <p className="muted">Carregando...</p>}
        {!loading && rooms.length === 0 && (
          <p className="muted">
            Você ainda não participa de nenhuma sala. Crie uma ou peça o link de convite ao seu mestre.
          </p>
        )}

        <div className="room-list">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="card room-card"
              role="link"
              tabIndex={0}
              title="Ver as configurações da sala"
              onClick={() => navigate(`/salas/${room.id}`)}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && e.key === 'Enter') navigate(`/salas/${room.id}`);
              }}
            >
              {room.coverUrl && (
                <img
                  key={room.coverUrl}
                  className="cover"
                  src={room.coverUrl}
                  alt=""
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
              )}
              <div className="row">
                <h3>{room.name}</h3>
                <span className={`badge ${room.role === 'MASTER' ? 'master' : ''}`}>
                  {room.role === 'MASTER' ? 'Mestre' : 'Jogador'}
                </span>
              </div>
              {room.description && <p className="muted">{room.description}</p>}
              <small className="muted">
                {SYSTEMS[room.system] ?? room.system} · {CAMPAIGN_TYPES[room.campaignType] ?? room.campaignType} ·{' '}
                {room.playerCount}/{room.maxPlayers} jogadores
              </small>
              <small className="muted">Mestre: {room.ownerName}</small>
              <div className="actions">
                <Link
                  className="btn"
                  to={`/salas/${room.id}/mesa`}
                  onClick={(e) => e.stopPropagation()}
                >
                  Abrir sala
                </Link>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
