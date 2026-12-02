import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const DRAWER_WIDTH_MAP = {
    'max-w-sm': 'max-w-[420px]',
    'max-w-md': 'max-w-[440px]',
    'max-w-lg': 'max-w-[480px]',
    'max-w-xl': 'max-w-[500px]',
    'max-w-2xl': 'max-w-[560px]',
    'max-w-3xl': 'max-w-[660px]',
    'max-w-4xl': 'max-w-[760px]',
    'max-w-5xl': 'max-w-[820px]',
};

/**
 * StandardModal Component
 * Unified right-side slide-over drawer matching the San Roque NHS Figma UI/UX.
 */
export default function StandardModal({
    isOpen,
    onClose,
    disableClose = false,
    eyebrow,
    title,
    subtitle,
    icon: Icon,
    badge,
    headerActions,
    footer,
    children,
    maxWidthClass = 'max-w-xl',
    zIndexClass = 'z-[9990]',
    bodyClassName = 'px-6 py-5 space-y-5 overflow-y-auto flex-1 custom-scrollbar-minimal',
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

    const resolvedWidth = DRAWER_WIDTH_MAP[maxWidthClass] || maxWidthClass;

    const drawerNode = (
        <div
            className={`fixed inset-0 ${zIndexClass} flex justify-end`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={subtitle ? subtitleId : undefined}
        >
            {/* Soft Forest Backdrop */}
            <div
                onClick={() => {
                    if (closeOnBackdrop && !disableClose) {
                        onClose?.();
                    }
                }}
                aria-hidden="true"
                className="fixed inset-0 bg-[#022C22]/30 backdrop-blur-[1px] transition-opacity"
            />

            {/* Right-Side Slide-Over Drawer Panel */}
            <div
                className={`relative z-10 w-full ${resolvedWidth} h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Clean White Header with Emerald Eyebrow Hierarchy */}
                {(title || eyebrow || Icon || onClose || headerActions) && (
                    <div className="px-6 py-5 bg-white border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
                        <div className="min-w-0">
                            {(eyebrow || Icon) && (
                                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#059669] mb-1">
                                    {Icon && <Icon size={13} className="shrink-0" />}
                                    <span>{eyebrow || 'San Roque NHS'}</span>
                                </div>
                            )}

                            <div className="flex items-center gap-2 flex-wrap">
                                {title && (
                                    <h2
                                        id={titleId}
                                        className="m-0 text-lg font-bold text-slate-900 tracking-tight leading-snug"
                                    >
                                        {title}
                                    </h2>
                                )}
                                {badge}
                            </div>

                            {subtitle && (
                                <p
                                    id={subtitleId}
                                    className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed"
                                >
                                    {subtitle}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {headerActions}
                            {onClose && !disableClose && (
                                <button
                                    type="button"
                                    onClick={() => onClose()}
                                    aria-label="Close panel"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 border-0 bg-transparent cursor-pointer transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Scrollable Drawer Body */}
                <div className={bodyClassName}>{children}</div>

                {/* Sticky Clean White Footer */}
                {footer && (
                    <div className="px-6 py-4 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(drawerNode, document.body);
    }

    return drawerNode;
}
