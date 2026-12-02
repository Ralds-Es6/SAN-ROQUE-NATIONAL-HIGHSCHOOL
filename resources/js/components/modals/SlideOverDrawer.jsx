import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function SlideOverDrawer({
    isOpen,
    onClose,
    eyebrow,
    title,
    subtitle,
    children,
    footer,
    widthClass = 'max-w-[460px]',
}) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && onClose) onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <div
                onClick={onClose}
                aria-hidden="true"
                className="fixed inset-0 bg-[#022C22]/30 backdrop-blur-[1px] transition-opacity"
            />

            {/* Drawer Panel */}
            <div
                role="dialog"
                aria-modal="true"
                className={`relative z-10 w-full ${widthClass} bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col`}
            >
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
                    <div className="min-w-0">
                        {eyebrow && (
                            <div className="text-[11px] font-semibold text-[#059669] mb-1">
                                {eyebrow}
                            </div>
                        )}
                        <h2 className="text-lg font-bold text-slate-900 tracking-tight m-0">
                            {title}
                        </h2>
                        {subtitle && (
                            <p className="text-xs text-slate-500 mt-1 mb-0">{subtitle}</p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close drawer"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0 shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 custom-scrollbar-minimal">
                    {children}
                </div>

                {/* Footer */}
                {footer && (
                    <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

