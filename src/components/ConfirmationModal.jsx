import { useEffect, useRef } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import './ConfirmationModal.css';

function ConfirmationModal({ title, message, details = [], cancelLabel, confirmLabel, onCancel, onConfirm }) {
  const cancelButtonRef = useRef(null);
  const confirmButtonRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    cancelButtonRef.current?.focus();
    return () => {
      window.requestAnimationFrame(() => {
        const nextModal = document.querySelector('[aria-modal="true"]');
        if (nextModal) {
          const nextFocusable = nextModal.querySelector('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
          nextFocusable?.focus();
        } else if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
          previouslyFocused.focus();
        }
      });
    };
  }, []);

  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    if (event.shiftKey && document.activeElement === cancelButtonRef.current) {
      event.preventDefault();
      confirmButtonRef.current?.focus();
    } else if (!event.shiftKey && document.activeElement === confirmButtonRef.current) {
      event.preventDefault();
      cancelButtonRef.current?.focus();
    }
  };

  return (
    <div
      className="confirmation-modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="confirmation-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmation-modal-title"
        aria-describedby="confirmation-modal-message"
        onKeyDown={handleKeyDown}
      >
        <header className="confirmation-modal-header">
          <span className="confirmation-modal-icon" aria-hidden="true">
            <FaExclamationTriangle />
          </span>
          <h2 id="confirmation-modal-title">{title}</h2>
        </header>
        <div className="confirmation-modal-body">
          <p id="confirmation-modal-message">{message}</p>
          {details.length > 0 && (
            <ul className="confirmation-modal-details">
              {details.map((detail, index) => <li key={`${index}-${detail}`}>{detail}</li>)}
            </ul>
          )}
        </div>
        <footer className="confirmation-modal-actions">
          <button ref={cancelButtonRef} type="button" className="confirmation-modal-cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button ref={confirmButtonRef} type="button" className="confirmation-modal-confirm" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default ConfirmationModal;
