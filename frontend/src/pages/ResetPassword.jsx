import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('Link de redefinição inválido ou sem token.');
      return;
    }
    if (password.length < 8) {
      setError('A nova senha precisa de ao menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      const data = await api('/auth/reset-password', {
        method: 'POST',
        body: {
          token,
          password,
          confirmPassword,
        },
      });
      setSuccess(
        data?.message || 'Senha redefinida com sucesso! Redirecionando para o login...'
      );
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 1500);
    } catch (err) {
      setError(err.message || 'Não foi possível salvar a nova senha.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="card form" onSubmit={handleSubmit}>
        <div>
          <h1>Redefinir senha</h1>
          <p className="subtitle">
            Digite a nova senha duas vezes para confirmar e substituir a senha anterior.
          </p>
        </div>

        {!token && (
          <p className="error">
            Token de redefinição não encontrado na URL. Solicite um novo link.
          </p>
        )}
        {error && <p className="error">{error}</p>}
        {success && <p className="muted">{success}</p>}

        <label>
          Nova senha
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo de 8 caracteres"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            disabled={loading || !token}
          />
        </label>

        <label>
          Confirmar nova senha
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Digite a nova senha novamente"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            disabled={loading || !token}
          />
        </label>

        <div className="actions stack">
          <button type="submit" disabled={loading || !token}>
            {loading ? 'Salvando nova senha...' : 'Salvar nova senha'}
          </button>
          <Link to="/login" className="btn ghost">
            Voltar para o login
          </Link>
        </div>
      </form>
    </main>
  );
}