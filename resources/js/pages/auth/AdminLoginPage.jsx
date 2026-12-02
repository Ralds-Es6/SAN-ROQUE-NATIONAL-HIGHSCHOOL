import React from 'react';
import LoginCard from '../../components/auth/LoginCard';

export default function AdminLoginPage({ onLogin, onNavigatePortal }) {
    return (
        <LoginCard
            role="admin"
            workspaceEyebrow="YOUR ACADEMIC WORKSPACE"
            heroTitle="A clearer view of academic operations."
            heroSubtitle="Manage enrollment, teaching load, and the weekly class schedule."
            highlights={[
                'Class scheduling',
                'Enrollment and faculty',
                'Teaching load management',
            ]}
            portalBadge="PRIVATE ADMIN PORTAL"
            title="Administrator sign in"
            subtitle="Use the account provided by your school."
            emailLabel="Administrator email"
            emailPlaceholder="Enter your administrator email"
            submitLabel="Sign in to Admin Portal"
            submitCaption="Private access for authorized school administrators."
            bottomFootnote="Restricted portal · San Roque National High School"
            onLogin={onLogin}
            onNavigatePortal={onNavigatePortal}
        />
    );
}
