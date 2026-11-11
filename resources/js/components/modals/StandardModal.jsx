import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * StandardModal Component
 * Standardized accessible modal dialog with header, scrollable body, and optional footer.
 */
export default function StandardModal({
    isOpen,
    onClose,
    disableClose = false,
    title,
    subtitle,
    icon: Icon,
    badge,
    headerActions,
    footer,
    children,
    maxWidthClass = 'max-w-2xl',
    zIndexClass = 'z-[9990]',
    bodyClassName = 'p-6 space-y-5 overflow-y-auto flex-1',
    closeOnBackdrop = true,
    ariaLabelledBy,
}) {
    const generatedTitleId = useId();
    const titleId = ariaLabelledBy || generatedTitleId;
    const subtitleId = useId();

    useEffect(() => {
        if (!isOpen) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !disableClose) {
                onClose?.();
            }
        };

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = originalOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, disableClose, onClose]);

    if (!isOpen) return null;

    const modalNode = (
        <div
            className={`fixed inset-0 bg-slate-900/75 backdrop-blur-xs ${zIndexClass} flex items-center justify-center p-4`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={subtitle ? subtitleId : undefined}
            onClick={(e) => {
                if (closeOnBackdrop && !disableClose && e.target === e.currentTarget) {
                    onClose?.();
                }
            }}
        >
            <div
                className={`w-full ${maxWidthClass} max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden`}
                onClick={(e) => e.stopPropagation()}
            >
                {(title || Icon || onClose || headerActions) && (
                    <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
                        <div className="flex items-center gap-3 min-w-0">
                            {Icon && (
                                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                    <Icon size={20} />
                                </div>
                            )}
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {title && (
                                        <h3
                                            id={titleId}
                                            className="m-0 text-base font-extrabold text-white truncate"
                                        >
                                            {title}
                                        </h3>
                                    )}
                                    {badge}
                                </div>
                                {subtitle && (
                                    <div
                                        id={subtitleId}
                                        className="text-xs text-slate-300 truncate mt-0.5"
                                    >
                                        {subtitle}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {headerActions}
                            {onClose && (
                                <button
                                    type="button"
                                    onClick={() => !disableClose && onClose()}
                                    disabled={disableClose}
                                    aria-label="Close modal"
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-0 cursor-pointer transition-colors disabled:opacity-50"
                                >
                                    <X size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <div className={bodyClassName}>{children}</div>

                {footer && (
                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
