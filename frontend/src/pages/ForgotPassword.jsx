import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Digite o seu e-mail cadastrado.');
      return;
    }

    setLoading(true);
    try {
      const data = await api('/auth/forgot-password', {
        method: 'POST',
        body: { email: trimmedEmail },
      });
      setSuccess(
        data?.message || 'Enviamos um link para redefinir a sua senha no e-mail informado.'
      );
    } catch (err) {
      setError(err.message || 'Não foi possível enviar o link de recuperação.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="card form" onSubmit={handleSubmit}>
        <div>
          <h1>Esqueci minha senha</h1>
          <p className="subtitle">
            Informe o e-mail da sua conta. Se estiver cadastrado, enviaremos um link para redefinir a senha.
          </p>
        </div>

        {error && <p className="error">{error}</p>}
        {success && <p className="muted">{success}</p>}

        <label>
          E-mail de login
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            autoComplete="email"
            required
            disabled={loading}
          />
        </label>

        <div className="actions stack">
          <button type="submit" disabled={loading}>
            {loading ? 'Enviando link...' : 'Enviar link de redefinição'}
          </button>
          <Link to="/login" className="btn ghost">
            Voltar para o login
          </Link>
        </div>
      </form>
    </main>
  );
}