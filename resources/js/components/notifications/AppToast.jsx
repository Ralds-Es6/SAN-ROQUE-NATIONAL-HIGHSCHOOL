import React from 'react';
import { X } from 'lucide-react';
import NotificationIcon from './NotificationIcon';

/**
 * AppToast Component
 * Clean light Figma toast card matching the San Roque NHS workspace design system.
 */
export default function AppToast({
    id,
    type = 'info',
    title,
    message,
    action = null,
    onDismiss,
}) {
    const getThemeClasses = () => {
        switch (type) {
            case 'delete':
            case 'error':
            case 'danger':
                return {
                    accent: 'bg-red-600',
                    iconBg: 'bg-red-50 text-red-600',
                    actionBtn: 'bg-red-600 hover:bg-red-700 text-white',
                };
            case 'warning':
                return {
                    accent: 'bg-amber-500',
                    iconBg: 'bg-amber-50 text-amber-600',
                    actionBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
                };
            case 'email':
            case 'success':
                return {
                    accent: 'bg-[#059669]',
                    iconBg: 'bg-[#EAF6F0] text-[#059669]',
                    actionBtn: 'bg-[#059669] hover:bg-[#047857] text-white',
                };
            default:
                return {
                    accent: 'bg-[#0D9488]',
                    iconBg: 'bg-teal-50 text-teal-600',
                    actionBtn: 'bg-[#059669] hover:bg-[#047857] text-white',
                };
        }
    };

    const theme = getThemeClasses();

    return (
        <div
            role="alert"
            className="relative w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-slate-200/90 shadow-lg overflow-hidden flex items-start gap-3 p-3.5 pl-4"
        >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${theme.accent}`} />

            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBg}`}>
                <NotificationIcon type={type} size={16} />
            </div>

            <div className="flex-1 min-w-0 pr-5">
                {title && (
                    <h4 className="m-0 text-xs font-bold text-slate-900 leading-snug">
                        {title}
                    </h4>
                )}
                {message && (
                    <p className="m-0 mt-0.5 text-xs text-slate-500 leading-relaxed break-words">
                        {message}
                    </p>
                )}
                {action?.label && action?.onClick && (
                    <button
                        type="button"
                        onClick={() => {
                            action.onClick();
                            if (onDismiss) onDismiss(id);
                        }}
                        className={`mt-2 inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border-0 cursor-pointer transition-colors ${theme.actionBtn}`}
                    >
                        {action.label}
                    </button>
                )}
            </div>

            {onDismiss && (
                <button
                    type="button"
                    onClick={() => onDismiss(id)}
                    aria-label="Dismiss notification"
                    className="absolute top-2.5 right-2.5 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer transition-colors"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
}
