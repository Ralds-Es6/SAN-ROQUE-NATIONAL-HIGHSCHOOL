import React, { createContext, useContext, useCallback, useEffect } from 'react';
import { Toaster, toast } from 'sonner';
import AppToast from './AppToast';
import notify, { setGlobalNotifyHandler } from './notify';

const NotificationContext = createContext(null);

const DEFAULT_DURATIONS = {
    delete: 5000,
    success: 4000,
    info: 3800,
    warning: 4800,
    error: 6000,
    danger: 6000,
    email: 4200,
    schedule: 4200,
    loading: Infinity,
};

/**
 * NotificationProvider
 * Central Sonner-powered toast notification provider for SRNHS.
 * Renders custom institutional green-themed AppToast cards inside Sonner's <Toaster />.
 */
export function NotificationProvider({ children }) {
    const dismiss = useCallback((id) => {
        toast.dismiss(id);
    }, []);

    const addToast = useCallback((type, title, message, options = {}) => {
        const toastId = options.id || `srnhs-toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const resolvedDuration = options.duration !== undefined
            ? (options.duration === 0 ? Infinity : options.duration)
            : (DEFAULT_DURATIONS[type] ?? 4000);

        toast.custom(
            (t) => (
                <AppToast
                    id={t}
                    type={type}
                    title={title}
                    message={message || ''}
                    action={options.action || null}
                    onDismiss={(dismissId) => toast.dismiss(dismissId)}
                />
            ),
            {
                id: toastId,
                duration: resolvedDuration,
            }
        );

        return toastId;
    }, []);

    useEffect(() => {
        addToast.dismiss = dismiss;
        setGlobalNotifyHandler(addToast);
        return () => {
            setGlobalNotifyHandler(null);
        };
    }, [addToast, dismiss]);

    const contextValue = {
        notify,
        success: (title, message, opt) => addToast('success', title, message, opt),
        deleteSuccess: (title, message, opt) => addToast('delete', title, message, opt),
        error: (title, message, opt) => addToast('error', title, message, opt),
        warning: (title, message, opt) => addToast('warning', title, message, opt),
        info: (title, message, opt) => addToast('info', title, message, opt),
        loading: (title, message, opt) => addToast('loading', title, message, { duration: Infinity, ...opt }),
        email: (title, message, opt) => addToast('email', title, message, opt),
        schedule: (title, message, opt) => addToast('schedule', title, message, opt),
        notFound: (title, message, opt) => notify.notFound(title, message, opt),
        conflict: (title, message, opt) => notify.conflict(title, message, opt),
        promise: (promiseOrFn, messages, opt) => notify.promise(promiseOrFn, messages, opt),
        dismiss,
    };

    return (
        <NotificationContext.Provider value={contextValue}>
            {children}
            <Toaster
                position="top-right"
                expand={true}
                visibleToasts={4}
                gap={10}
                closeButton={false}
                toastOptions={{
                    unstyled: true,
                    className: 'no-print',
                }}
            />
        </NotificationContext.Provider>
    );
}

export function useNotify() {
    const ctx = useContext(NotificationContext);
    if (!ctx) {
        return notify;
    }
    return ctx;
}
