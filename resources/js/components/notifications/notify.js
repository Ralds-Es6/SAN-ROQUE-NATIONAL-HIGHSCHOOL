import { toast } from 'sonner';

// Global bridge for non-component files / callbacks
let globalNotifyHandler = null;

export const setGlobalNotifyHandler = (handler) => {
    globalNotifyHandler = handler;
};

export const getGlobalNotifyHandler = () => globalNotifyHandler;

const dispatch = (type, title, message, options = {}) => {
    if (globalNotifyHandler) {
        return globalNotifyHandler(type, title, message, options);
    }
    // Fallback directly to Sonner if invoked outside mounted provider
    if (type === 'error' || type === 'danger') {
        return toast.error(title, { description: message });
    }
    if (type === 'warning') {
        return toast.warning(title, { description: message });
    }
    if (type === 'success' || type === 'email' || type === 'schedule') {
        return toast.success(title, { description: message });
    }
    if (type === 'loading') {
        return toast.loading(title, { description: message });
    }
    return toast.info(title, { description: message });
};

export const notify = {
    success: (title, message, options = {}) =>
        dispatch('success', title, message, options),

    error: (title, message, options = {}) =>
        dispatch('error', title, message, options),

    warning: (title, message, options = {}) =>
        dispatch('warning', title, message, options),

    info: (title, message, options = {}) =>
        dispatch('info', title, message, options),

    loading: (title, message, options = {}) =>
        dispatch('loading', title, message, { duration: Infinity, ...options }),

    deleteSuccess: (title, message, options = {}) =>
        dispatch('delete', title, message, { operation: 'delete', result: 'success', ...options }),

    email: (title, message, options = {}) =>
        dispatch('email', title, message, options),

    schedule: (title, message, options = {}) =>
        dispatch('schedule', title, message, options),

    notFound: (title = 'Record Not Found', message = 'The requested record was not found.', options = {}) =>
        dispatch('warning', title, message, options),

    conflict: (title = 'Schedule Conflict', message = 'The selected time slot overlaps with an existing schedule.', options = {}) =>
        dispatch('error', title, message, options),

    createSuccess: (title, message, options = {}) =>
        dispatch('success', title, message, { operation: 'create', result: 'success', ...options }),

    updateSuccess: (title, message, options = {}) =>
        dispatch('success', title, message, { operation: 'update', result: 'success', ...options }),

    saveSuccess: (title, message, options = {}) =>
        dispatch('success', title, message, { operation: 'save', result: 'success', ...options }),

    deleteFailed: (title, message, options = {}) =>
        dispatch('error', title, message, { operation: 'delete', result: 'error', ...options }),

    validationError: (title, message, options = {}) =>
        dispatch('error', title, message, { result: 'validation_error', ...options }),

    requestError: (title, message, options = {}) =>
        dispatch('error', title, message, { result: 'error', ...options }),

    badRequest: (title, message, options = {}) =>
        dispatch('error', title, message, { result: 'bad_request', ...options }),

    semantic: (semanticEvent, title, message, options = {}) => {
        const type = (semanticEvent.includes('SUCCESS') || semanticEvent === 'SAVE') ? 'success'
                   : (semanticEvent.includes('DELETE') && semanticEvent.includes('SUCCESS')) ? 'delete'
                   : (semanticEvent.includes('ERROR') || semanticEvent.includes('CONFLICT')) ? 'error'
                   : (semanticEvent.includes('WARN') || semanticEvent.includes('NOT_FOUND')) ? 'warning'
                   : 'info';
        return dispatch(type, title, message, options);
    },

    promise: async (promiseOrFn, messages = {}, options = {}) => {
        const id = options.id || `srnhs-promise-${Date.now()}`;
        dispatch('loading', messages.loadingTitle || 'Processing...', messages.loadingMessage || 'Please wait...', { id });
        try {
            const p = typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn;
            const result = await p;
            const successTitle = typeof messages.successTitle === 'function' ? messages.successTitle(result) : (messages.successTitle || 'Completed');
            const successMessage = typeof messages.successMessage === 'function' ? messages.successMessage(result) : (messages.successMessage || '');
            dispatch('success', successTitle, successMessage, { id });
            return result;
        } catch (err) {
            const errorTitle = typeof messages.errorTitle === 'function' ? messages.errorTitle(err) : (messages.errorTitle || 'Action Failed');
            const errorMessage = typeof messages.errorMessage === 'function' ? messages.errorMessage(err) : (err?.message || messages.errorMessage || 'An unexpected error occurred.');
            dispatch('error', errorTitle, errorMessage, { id });
            throw err;
        }
    },

    fromApiResponse: (res, defaultTitle = 'Notification') => {
        if (!res) return;
        const op = res.operation || (res.status === 'delete_success' ? 'delete' : null);
        const result = res.status || (res.success ? 'success' : 'error');
        const type = op === 'delete'
            ? 'delete'
            : (res.status === 'conflict' ? 'error' : (res.status || (res.success ? 'success' : 'error')));
        return dispatch(type, defaultTitle, res.message || '', { operation: op, result });
    },

    dismiss: (id) => {
        if (globalNotifyHandler && globalNotifyHandler.dismiss) {
            globalNotifyHandler.dismiss(id);
        } else {
            toast.dismiss(id);
        }
    }
};

export default notify;
