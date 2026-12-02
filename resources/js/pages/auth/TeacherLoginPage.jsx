import React from 'react';
import LoginCard from '../../components/auth/LoginCard';

export default function TeacherLoginPage({ onLogin, onNavigatePortal }) {
    return (
        <LoginCard
            role="teacher"
            workspaceEyebrow="YOUR TEACHING WORKSPACE"
            heroTitle="A clearer view of your teaching day."
            heroSubtitle="View your teaching schedule, class assignments, and advisory students."
            highlights={[
                'Your teaching schedule',
                'Your classes and students',
                'A timetable you can print',
            ]}
            portalBadge="PRIVATE TEACHER PORTAL"
            title="Teacher sign in"
            subtitle="Use the account provided by your school."
            emailLabel="Teacher email"
            emailPlaceholder="Enter your teacher email"
            submitLabel="Sign in to Teacher Portal"
            submitCaption="Private access for assigned faculty members."
            bottomFootnote="Restricted portal · San Roque National High School"
            onLogin={onLogin}
            onNavigatePortal={onNavigatePortal}
        />
    );
}
