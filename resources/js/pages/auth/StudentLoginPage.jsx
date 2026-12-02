import React from 'react';
import LoginCard from '../../components/auth/LoginCard';

export default function StudentLoginPage({ onLogin, onNavigatePortal }) {
    return (
        <LoginCard
            role="student"
            workspaceEyebrow="YOUR STUDENT WORKSPACE"
            heroTitle="A clearer view of your school day."
            heroSubtitle="Find your weekly schedule, see your subjects, and keep a copy of your timetable."
            highlights={[
                'Your weekly schedule',
                'Subjects and teachers',
                'A timetable you can print',
            ]}
            portalBadge="STUDENT PORTAL"
            title="Student sign in"
            subtitle="Use the account provided by your school."
            emailLabel="Student email / LRN"
            emailPlaceholder="Enter your student email or LRN"
            submitLabel="Sign in as student"
            submitCaption="For enrolled students of San Roque National High School."
            bottomFootnote="Faculty and administrators: use your private portal link."
            onLogin={onLogin}
            onNavigatePortal={onNavigatePortal}
        />
    );
}
