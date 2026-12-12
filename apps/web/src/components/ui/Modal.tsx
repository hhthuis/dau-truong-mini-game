import React, { useEffect } from 'react';
import ReactDOM from 'react-dom';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, title, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const dialog = (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <h2 style={{ fontSize: '1.35rem' }}>{title}</h2>
          <button
            type="button"
            className="arcade-btn arcade-btn--ghost arcade-btn--sm"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <ArcadeIcon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return ReactDOM.createPortal(dialog, document.body);
  }

  return dialog;
};
