import React, { useState } from 'react';
import { X } from 'lucide-react';
import NotificationIcon from './NotificationIcon';

/**
 * NotificationBanner Component
 * Persistent contextual inline alert/status banner using Lucide React icons.
 * Harmonized with the SRNHS Forest Green & Emerald UI architecture.
 */
export default function NotificationBanner({
    variant,
    type = 'info',
    title,
    message,
    badge = null,
    action = null,
    dismissible = false,
    onDismiss,
    onClose,
    compact = false,
    className = '',
    style = {},
}) {
    const [dismissed, setDismissed] = useState(false);

    if (dismissed || (!title && !message)) return null;

    const resolvedType = variant || type;
    const handleClose = () => {
        setDismissed(true);
        if (onDismiss) onDismiss();
        if (onClose) onClose();
    };

    const showClose = dismissible || Boolean(onDismiss) || Boolean(onClose);

    const getPalette = () => {
        switch (resolvedType) {
            case 'success':
            case 'email':
                return {
                    wrapper: 'bg-emerald-50/95 border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-500/40',
                    accent: 'bg-emerald-600',
                    iconWell: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
                    title: 'text-emerald-950 dark:text-emerald-200',
                    body: 'text-emerald-900/85 dark:text-emerald-300/90',
                    badge: 'bg-emerald-600 text-white',
                    closeBtn: 'text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/20',
                    actionBtn: 'bg-emerald-700 hover:bg-emerald-800 text-white',
                };
            case 'warning':
                return {
                    wrapper: 'bg-amber-50/95 border-amber-300 dark:bg-amber-950/35 dark:border-amber-500/40',
                    accent: 'bg-amber-500',
                    iconWell: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
                    title: 'text-amber-950 dark:text-amber-200',
                    body: 'text-amber-900/90 dark:text-amber-300/90',
                    badge: 'bg-amber-600 text-white',
                    closeBtn: 'text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/20',
                    actionBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
                };
            case 'danger':
            case 'error':
            case 'delete':
                return {
                    wrapper: 'bg-rose-50/95 border-rose-300 dark:bg-rose-950/35 dark:border-rose-500/40',
                    accent: 'bg-rose-600',
                    iconWell: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
                    title: 'text-rose-950 dark:text-rose-200',
                    body: 'text-rose-900/90 dark:text-rose-300/90',
                    badge: 'bg-rose-600 text-white',
                    closeBtn: 'text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-500/20',
                    actionBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
                };
            case 'schedule':
            case 'info':
            default:
                return {
                    wrapper: 'bg-teal-50/95 border-teal-300 dark:bg-teal-950/35 dark:border-teal-500/40',
                    accent: 'bg-teal-600',
                    iconWell: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
                    title: 'text-teal-950 dark:text-teal-200',
                    body: 'text-teal-900/85 dark:text-teal-300/90',
                    badge: 'bg-teal-700 text-white',
                    closeBtn: 'text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-500/20',
                    actionBtn: 'bg-teal-700 hover:bg-teal-800 text-white',
                };
        }
    };

    const palette = getPalette();

    const renderAction = () => {
        if (!action) return null;
        if (React.isValidElement(action)) return action;
        if (action.label && action.onClick) {
            return (
                <button
                    type="button"
                    onClick={action.onClick}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-0 cursor-pointer transition-colors whitespace-nowrap shadow-xs ${palette.actionBtn}`}
                >
                    {action.icon && <action.icon size={13} />}
                    <span>{action.label}</span>
                </button>
            );
        }
        return null;
    };

    return (
        <div
            role="status"
            style={style}
            className={`relative rounded-2xl border overflow-hidden shadow-xs transition-all ${
                compact ? 'px-4 py-3 pl-5' : 'px-5 py-4 pl-6'
            } flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${palette.wrapper} ${className}`}
        >
            {/* Left Accent Stripe */}
            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${palette.accent}`} />

            <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${palette.iconWell}`}>
                    <NotificationIcon type={resolvedType} size={18} />
                </div>
                <div className="min-w-0 flex-1">
                    {(title || badge) && (
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            {title && (
                                <h5 className={`m-0 text-sm font-extrabold tracking-tight ${palette.title}`}>
                                    {title}
                                </h5>
                            )}
                            {badge && (
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${palette.badge}`}>
                                    {badge}
                                </span>
                            )}
                        </div>
                    )}
                    {message && (
                        <div className={`m-0 text-xs font-medium leading-relaxed ${palette.body}`}>
                            {message}
                        </div>
                    )}
                </div>
            </div>

            {(action || showClose) && (
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {renderAction()}
                    {showClose && (
                        <button
                            type="button"
                            onClick={handleClose}
                            aria-label="Dismiss notification banner"
                            className={`p-1.5 rounded-lg border-0 bg-transparent cursor-pointer transition-colors flex items-center justify-center ${palette.closeBtn}`}
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

