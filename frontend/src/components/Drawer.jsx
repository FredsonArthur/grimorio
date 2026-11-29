import { useEffect } from 'react';

export default function Drawer({ title, onClose, children }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  return (
    <div className="drawer-backdrop" onClick={handleBackdropClick}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer-header">
          <h3>{title}</h3>
          <button type="button" className="ghost" onClick={onClose}>Fechar</button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}