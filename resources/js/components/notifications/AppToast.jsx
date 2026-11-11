import React from 'react';
import { X } from 'lucide-react';
import NotificationIcon from './NotificationIcon';

/**
 * AppToast Component
 * Custom Sonner toast view matching the SRNHS 70% Forest Green & Emerald UI.
 * Uses strictly Lucide React icons via NotificationIcon and supports action buttons.
 */
export default function AppToast({
    id,
    type = 'info', // 'success' | 'warning' | 'error' | 'danger' | 'info' | 'loading' | 'email' | 'schedule' | 'delete'
    title,
    message,
    action = null, // { label: string, onClick: () => void }
    onDismiss,
}) {
    const getThemeClasses = () => {
        switch (type) {
            case 'delete':
                return {
                    container: 'bg-rose-50 border-rose-300 dark:bg-zinc-900 dark:border-rose-500/40',
                    accent: 'bg-rose-600',
                    iconBg: 'bg-rose-100 dark:bg-rose-500/20',
                    title: 'text-rose-950 dark:text-rose-200',
                    desc: 'text-rose-900/90 dark:text-rose-300',
                    close: 'text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-500/20',
                    actionBtn: 'bg-rose-700 hover:bg-rose-800 text-white',
                };
            case 'warning':
                return {
                    container: 'bg-amber-50 border-amber-300 dark:bg-zinc-900 dark:border-amber-500/40',
                    accent: 'bg-amber-500',
                    iconBg: 'bg-amber-100 dark:bg-amber-500/20',
                    title: 'text-amber-950 dark:text-amber-200',
                    desc: 'text-amber-900/90 dark:text-amber-300',
                    close: 'text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/20',
                    actionBtn: 'bg-amber-700 hover:bg-amber-800 text-white',
                };
            case 'error':
            case 'danger':
                return {
                    container: 'bg-red-50 border-red-300 dark:bg-zinc-900 dark:border-red-500/40',
                    accent: 'bg-red-600',
                    iconBg: 'bg-red-100 dark:bg-red-500/20',
                    title: 'text-red-950 dark:text-red-200',
                    desc: 'text-red-900/90 dark:text-red-300',
                    close: 'text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-500/20',
                    actionBtn: 'bg-red-700 hover:bg-red-800 text-white',
                };
            case 'email':
            case 'success':
                return {
                    container: 'bg-emerald-50 border-emerald-300 dark:bg-zinc-900 dark:border-emerald-500/40',
                    accent: 'bg-emerald-600',
                    iconBg: 'bg-emerald-100 dark:bg-emerald-500/20',
                    title: 'text-emerald-950 dark:text-emerald-200',
                    desc: 'text-emerald-900/90 dark:text-emerald-300',
                    close: 'text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/20',
                    actionBtn: 'bg-emerald-700 hover:bg-emerald-800 text-white',
                };
            case 'schedule':
            case 'loading':
            case 'info':
            default:
                return {
                    container: 'bg-teal-50 border-teal-300 dark:bg-zinc-900 dark:border-teal-500/40',
                    accent: 'bg-teal-600',
                    iconBg: 'bg-teal-100 dark:bg-teal-500/20',
                    title: 'text-teal-950 dark:text-teal-200',
                    desc: 'text-teal-900/90 dark:text-teal-300',
                    close: 'text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-500/20',
                    actionBtn: 'bg-teal-700 hover:bg-teal-800 text-white',
                };
        }
    };

    const theme = getThemeClasses();

    return (
        <div
            role="alert"
            className={`relative w-[370px] max-w-[calc(100vw-2rem)] rounded-2xl border shadow-lg overflow-hidden flex items-start gap-3 p-3.5 pl-4 transition-all ${theme.container}`}
        >
            {/* Left Accent Bar */}
            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${theme.accent}`} />

            {/* Icon Well */}
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBg}`}>
                <NotificationIcon type={type} size={18} />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pr-5">
                {title && (
                    <h4 className={`m-0 text-sm font-extrabold tracking-tight leading-snug ${theme.title}`}>
                        {title}
                    </h4>
                )}
                {message && (
                    <p className={`m-0 mt-0.5 text-xs font-medium leading-relaxed break-words ${theme.desc}`}>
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
                        className={`mt-2 inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border-0 cursor-pointer transition-colors ${theme.actionBtn}`}
                    >
                        {action.label}
                    </button>
                )}
            </div>

            {/* Close Button */}
            {onDismiss && (
                <button
                    type="button"
                    onClick={() => onDismiss(id)}
                    aria-label="Close notification"
                    className={`absolute top-2.5 right-2.5 p-1 rounded-lg border-0 bg-transparent cursor-pointer transition-colors flex items-center justify-center ${theme.close}`}
                >
                    <X size={15} />
                </button>
            )}
        </div>
    );
}
