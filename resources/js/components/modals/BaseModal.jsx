import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * BaseModal Component
 * Centered modal dialog using the SRNHS modal classes in app.css.
 */
export default function BaseModal({
    isOpen,
    onClose,
    title,
    maxWidth = '540px',
    showCloseButton = true,
    closeOnBackdrop = true,
    children,
}) {
    useEffect(() => {
        if (!isOpen) return undefined;

        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && closeOnBackdrop && onClose) {
                onClose();
            }
        };

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = originalOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, closeOnBackdrop, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="srnhs-modal-overlay srnhs-overlay-enter"
            onClick={(e) => {
                if (closeOnBackdrop && e.target === e.currentTarget && onClose) {
                    onClose();
                }
            }}
            role="dialog"
            aria-modal="true"
        >
            <div
                className="srnhs-modal-box srnhs-modal-enter"
                style={{ maxWidth }}
                onClick={(e) => e.stopPropagation()}
            >
                {(title || showCloseButton) && (
                    <div className="srnhs-modal-header">
                        {title ? (
                            <h3 className="srnhs-modal-title">{title}</h3>
                        ) : (
                            <div />
                        )}
                        {showCloseButton && onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="srnhs-modal-close-btn"
                                aria-label="Close modal"
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>
                )}

                <div className="srnhs-modal-body">{children}</div>
            </div>
        </div>
    );
}
