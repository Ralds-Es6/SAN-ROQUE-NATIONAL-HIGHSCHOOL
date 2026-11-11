import React from 'react';
import NotificationBanner from './notifications/NotificationBanner';

export default function Alert({ type = 'success', title, message, onClose }) {
    if (!message && !title) return null;

    return (
        <NotificationBanner
            variant={type}
            title={title}
            message={message}
            onClose={onClose}
            compact
            className="mb-3"
        />
    );
}
