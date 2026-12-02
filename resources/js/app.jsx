import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { srnhsApi } from './api/endpoints';
import RoleHeader from './components/RoleHeader';
import { NotificationProvider } from './components/notifications/NotificationProvider';
import { notify } from './components/notifications/notify';

import LandingPage from './pages/LandingPage';
import AdminLoginPage from './pages/auth/AdminLoginPage';
import TeacherLoginPage from './pages/auth/TeacherLoginPage';
import StudentLoginPage from './pages/auth/StudentLoginPage';
import AccessDeniedPage from './pages/auth/AccessDeniedPage';

// Portal & Feature Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import TeacherManagement from './pages/admin/TeacherManagement';
import SubjectsMasterlistPage from './pages/admin/SubjectsMasterlistPage';
import NotificationLogsPage from './pages/admin/NotificationLogsPage';
import TeacherPortal from './pages/teacher/TeacherPortal';
import StudentPortal from './pages/student/StudentPortal';
import StudentProvisioningPage from './pages/admin/StudentProvisioningPage';
import FirstTimePasswordChangeModal from './components/modals/FirstTimePasswordChangeModal';
import ReportsPage from './pages/admin/ReportsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import Sidebar from './components/Sidebar';

const PRIVATE_LOGIN_ROUTES = {
    admin: '/portal/srnhs-admin',
    teacher: '/portal/srnhs-faculty',
    student: '/portal/srnhs-student',
};

function AppContent() {
    // Current user session & role
    const [currentUser, setCurrentUser] = useState(null);
    const [currentPath, setCurrentPath] = useState(window.location.pathname);
    
    // Core data state
    const [workloadData, setWorkloadData] = useState(null);
    const [teachers, setTeachers] = useState([]);
    const [classes, setClasses] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [schedules, setSchedules] = useState([]);
    const [notifications, setNotifications] = useState([]);

    // UI state
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Ensure clean light mode on mount
    useEffect(() => {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
        try {
            localStorage.removeItem('srnhs_theme_mode');
        } catch {
            // ignore storage errors
        }
    }, []);

    // Client-side Navigation helper
    const navigate = (path) => {
        window.history.pushState({}, '', path);
        setCurrentPath(path);
    };

    // Listen to browser Back/Forward navigation
    useEffect(() => {
        const handlePopState = () => setCurrentPath(window.location.pathname);
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // Fetch initial user & admin data
    const refreshData = useCallback(async (isBackground = false, knownUser = null) => {
        if (!isBackground) setLoading(true);
        else setIsRefreshing(true);

        try {
            const user = knownUser || (await srnhsApi.getCurrentUser());
            setCurrentUser(user);

            // Fetch admin data only if authenticated user is admin
            if (user && user.role === 'admin') {
                const results = await Promise.allSettled([
                    srnhsApi.getWorkloadOverview(),
                    srnhsApi.getTeachers(),
                    srnhsApi.getClasses(),
                    srnhsApi.getSubjects(),
                    srnhsApi.getSchedules(),
                    srnhsApi.getNotifications(),
                ]);

                const [wRes, tRes, cRes, sRes, schRes, nRes] = results;

                const tData = tRes.status === 'fulfilled' && Array.isArray(tRes.value) ? tRes.value : [];
                const cData = cRes.status === 'fulfilled' && Array.isArray(cRes.value) ? cRes.value : [];
                const sData = sRes.status === 'fulfilled' && Array.isArray(sRes.value) ? sRes.value : [];
                const schData = schRes.status === 'fulfilled' && Array.isArray(schRes.value) ? schRes.value : [];
                const nData = nRes.status === 'fulfilled' && Array.isArray(nRes.value) ? nRes.value : [];
                const wData = wRes.status === 'fulfilled' && wRes.value ? wRes.value : {
                    total_teachers: tData.length,
                    total_students: 0,
                    enrolled_students: 0,
                    unassigned_students: 0,
                    total_classes: cData.length,
                    total_subjects: sData.length,
                    total_schedules: schData.length,
                    total_teaching_hours: 0,
                    weekly_day_distribution: [],
                    teacher_summaries: [],
                };

                setWorkloadData(wData);
                setTeachers(tData);
                setClasses(cData);
                setSubjects(sData);
                setSchedules(schData);
                setNotifications(nData);
            }
        } catch (err) {
            console.error('Data refresh error:', err);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    useEffect(() => {
        refreshData();
    }, [refreshData]);

    // Handle Login submission from dedicated role pages
    const handleLogin = async (credentials) => {
        try {
            const res = await srnhsApi.login(credentials);
            const loggedInUser = res.user;
            setCurrentUser(loggedInUser);
            notify.success(`Welcome back, ${loggedInUser.name}!`, `Authenticated as ${loggedInUser.role.toUpperCase()}`);
            
            const targetDashboard = res.redirect_url || `/${loggedInUser.role}/dashboard`;
            navigate(targetDashboard);
            await refreshData(true, loggedInUser);
        } catch (err) {
            throw err;
        }
    };

    // Quick demo role switch (for evaluator convenience)
    const handleSwitchRole = useCallback(async (role, targetPath = null) => {
        setIsMobileSidebarOpen(false);
        setIsRefreshing(true);
        try {
            const res = await srnhsApi.switchDemoUser(role);
            const switchedUser = res.user;
            setCurrentUser(switchedUser);
            notify.info(
                'Role Switched', 
                `Switched to ${role.toUpperCase()} mode (${switchedUser.name})`
            );
            const destination = targetPath && targetPath.startsWith(`/${role}`) && !targetPath.endsWith('/login')
                ? (targetPath === `/${role}` ? `/${role}/dashboard` : targetPath)
                : `/${role}/dashboard`;
            navigate(destination);
            await refreshData(true, switchedUser);
        } catch (err) {
            notify.error('Role Switch Failed', err.message);
        } finally {
            setIsRefreshing(false);
        }
    }, [refreshData]);

    // Ensure authenticated users visiting their own private login route are redirected to their dashboard
    useEffect(() => {
        if (!currentUser) return;

        const ownPrivateLogin = PRIVATE_LOGIN_ROUTES[currentUser.role];
        if (
            currentPath === '/login' ||
            currentPath === ownPrivateLogin ||
            currentPath === `/${currentUser.role}/login` ||
            currentPath === `/${currentUser.role}`
        ) {
            const target = `/${currentUser.role}/dashboard`;
            window.history.replaceState({}, '', target);
            setCurrentPath(target);
        }
    }, [currentUser, currentPath]);

    // Logout -> redirects strictly back to that role's isolated private login route
    const handleLogout = async () => {
        const prevRole = currentUser?.role || 'student';
        try {
            await srnhsApi.logout();
        } catch (err) {
            console.error('Logout error:', err);
        }
        setCurrentUser(null);
        notify.info('Logged Out', 'You have been safely signed out of your session.');
        navigate(PRIVATE_LOGIN_ROUTES[prevRole] || PRIVATE_LOGIN_ROUTES.student);
    };

    // Actions for Admin operations
    const handleSaveTeacher = async (teacherData, id = null) => {
        try {
            if (id) {
                await srnhsApi.updateTeacher(id, teacherData);
                notify.success('Teacher Updated', `${teacherData.name}'s information has been successfully saved.`);
            } else {
                await srnhsApi.createTeacher(teacherData);
                notify.success('Teacher Added', `${teacherData.name} has been added to the faculty directory.`);
            }
            await refreshData(true);
        } catch (err) {
            notify.error('Action Failed', err.message || 'Unable to save teacher record.');
            throw err;
        }
    };

    const handleDeleteTeacher = async (teacher) => {
        try {
            await srnhsApi.deleteTeacher(teacher.id);
            notify.success('Teacher Deleted', `${teacher.name}'s account has been removed.`);
            await refreshData(true);
        } catch (err) {
            notify.error('Action Failed', err.message || 'Unable to delete teacher record.');
            throw err;
        }
    };

    // ==========================================
    // ROUTE & ACCESS CONTROL EVALUATION
    // ==========================================

    // Loading Splash
    if (loading && !currentUser) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0F172A', color: '#FFFFFF' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', borderColor: '#059669', borderTopColor: 'transparent', marginBottom: '1rem' }}></div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94A3B8' }}>Loading San Roque National High School Portal...</div>
            </div>
        );
    }

    // Public / Landing Page route
    if (currentPath === '/' || currentPath === '/landing' || currentPath === '/home') {
        return (
            <LandingPage 
                onNavigate={navigate} 
                onQuickLogin={handleLogin} 
                currentUser={currentUser} 
                onLogout={handleLogout}
            />
        );
    }

    // Isolated Private Login Routes (Each role has its own dedicated private login path)
    if (currentPath === PRIVATE_LOGIN_ROUTES.admin) {
        if (currentUser && currentUser.role === 'admin') {
            window.history.replaceState({}, '', '/admin/dashboard');
        } else {
            return <AdminLoginPage onLogin={handleLogin} onNavigatePortal={navigate} />;
        }
    }
    if (currentPath === PRIVATE_LOGIN_ROUTES.teacher) {
        if (currentUser && currentUser.role === 'teacher') {
            window.history.replaceState({}, '', '/teacher/dashboard');
        } else {
            return <TeacherLoginPage onLogin={handleLogin} onNavigatePortal={navigate} />;
        }
    }
    if (currentPath === PRIVATE_LOGIN_ROUTES.student || currentPath === '/student/login' || currentPath === '/login') {
        if (currentUser && currentUser.role === 'student') {
            window.history.replaceState({}, '', '/student/schedule');
        } else if (!currentUser) {
            return <StudentLoginPage onLogin={handleLogin} onNavigatePortal={navigate} />;
        } else {
            return <StudentLoginPage onLogin={handleLogin} onNavigatePortal={navigate} />;
        }
    }

    // Unauthenticated guard for protected portal routes — NEVER expose Admin/Teacher login forms on generic /admin or /teacher paths
    if (!currentUser) {
        if (currentPath.startsWith('/admin') || currentPath.startsWith('/teacher')) {
            return (
                <AccessDeniedPage
                    currentUser={null}
                    attemptedPath={currentPath}
                    onReturnToDashboard={() => navigate('/')}
                />
            );
        }
        if (currentPath.startsWith('/student')) {
            return <StudentLoginPage onLogin={handleLogin} onNavigatePortal={navigate} />;
        }
        return (
            <LandingPage 
                onNavigate={navigate} 
                onQuickLogin={handleLogin} 
                currentUser={null} 
                onLogout={handleLogout} 
            />
        );
    }

    const resolvedPath = (
        currentPath === '/login' ||
        currentPath === PRIVATE_LOGIN_ROUTES[currentUser.role] ||
        currentPath === `/${currentUser.role}/login` ||
        currentPath === `/${currentUser.role}`
    )
        ? `/${currentUser.role}/dashboard`
        : currentPath;

    const isAdminRoute = resolvedPath.startsWith('/admin');
    const isTeacherRoute = resolvedPath.startsWith('/teacher');
    const isStudentRoute = resolvedPath.startsWith('/student');

    if (
        (isAdminRoute && currentUser.role !== 'admin') ||
        (isTeacherRoute && currentUser.role !== 'teacher') ||
        (isStudentRoute && currentUser.role !== 'student')
    ) {
        return (
            <AccessDeniedPage
                currentUser={currentUser}
                attemptedPath={currentPath}
                onReturnToDashboard={() => navigate(`/${currentUser.role}/dashboard`)}
                onLogout={handleLogout}
            />
        );
    }

    // Active Tab for Admin
    let activeAdminTab = 'dashboard';
    let selectedClassroomId = null;
    if (currentPath.startsWith('/admin/')) {
        const sub = currentPath.replace('/admin/', '');
        if (sub.startsWith('students/classroom/') || sub.startsWith('classrooms/')) {
            activeAdminTab = 'classrooms';
            const parts = sub.split('/');
            selectedClassroomId = parseInt(parts[parts.length - 1], 10) || null;
        } else if (sub === 'classrooms') {
            activeAdminTab = 'classrooms';
        } else if (sub.startsWith('schedules/')) {
            activeAdminTab = 'schedules';
            const parts = sub.split('/');
            selectedClassroomId = parseInt(parts[parts.length - 1], 10) || null;
        } else if (sub === 'schedules') {
            activeAdminTab = 'schedules';
        } else if (['dashboard', 'teachers', 'teacher-rbac', 'subjects', 'students', 'notifications', 'reports', 'settings'].includes(sub)) {
            activeAdminTab = sub;
        }
    }

    // Active Tab for Teacher
    let activeTeacherTab = 'dashboard';
    if (currentPath.startsWith('/teacher/')) {
        const sub = currentPath.replace('/teacher/', '');
        if (['dashboard', 'classes', 'schedule', 'loads', 'students'].includes(sub)) {
            activeTeacherTab = sub === 'loads' || sub === 'students' ? 'classes' : sub;
        }
    }

    // Active Tab for Student
    let activeStudentTab = 'schedule';
    if (currentPath.startsWith('/student/')) {
        const sub = currentPath.replace('/student/', '');
        if (sub === 'subjects') {
            activeStudentTab = 'subjects';
        } else {
            activeStudentTab = 'schedule';
        }
    }

    const activeTabForRole = currentUser?.role === 'admin' 
        ? activeAdminTab 
        : currentUser?.role === 'teacher' 
            ? activeTeacherTab 
            : activeStudentTab;

    const handleNavigateTab = (tabId) => {
        if (!currentUser) return;
        navigate(`/${currentUser.role}/${tabId}`);
    };

    return (
        <div className="app-container">
            {/* First-Time Student Login Mandatory Password Change Modal */}
            <FirstTimePasswordChangeModal
                isOpen={Boolean(currentUser?.role === 'student' && currentUser?.must_change_password)}
                user={currentUser}
                onSuccess={(updatedUser) => {
                    setCurrentUser(updatedUser);
                }}
            />

            {/* Sidebar Navigation: Rendered for all authenticated roles */}
            {currentUser && (
                <Sidebar
                    currentUser={currentUser}
                    activeTab={activeTabForRole}
                    onNavigateTab={handleNavigateTab}
                    isOpenMobile={isMobileSidebarOpen}
                    onCloseMobile={() => setIsMobileSidebarOpen(false)}
                    onLogout={handleLogout}
                />
            )}

            {/* Main Application Area */}
            <div className="main-wrapper">
                <RoleHeader
                    currentUser={currentUser}
                    activeTab={activeTabForRole}
                    onNavigateTab={handleNavigateTab}
                    onRefresh={() => refreshData(true)}
                    isRefreshing={isRefreshing}
                    onLogout={handleLogout}
                    onNavigateLanding={() => navigate('/')}
                    onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
                    notifications={notifications}
                    teachers={teachers}
                    classes={classes}
                    subjects={subjects}
                />

                <main className="content-area">
                    {/* ROLE-SPECIFIC VIEWS */}
                    {currentUser?.role === 'teacher' && (
                        <TeacherPortal 
                            activeTab={activeTeacherTab} 
                            onNavigateTab={(tab) => navigate(`/teacher/${tab}`)} 
                        />
                    )}

                    {currentUser?.role === 'student' && (
                        <StudentPortal 
                            activeTab={activeStudentTab} 
                            onNavigateTab={(tab) => navigate(`/student/${tab}`)} 
                        />
                    )}

                    {currentUser?.role === 'admin' && (
                        <>
                            {activeAdminTab === 'dashboard' && (
                                <AdminDashboard 
                                    workloadData={workloadData} 
                                    teachers={teachers}
                                    classes={classes}
                                    subjects={subjects}
                                    schedules={schedules}
                                    loading={loading}
                                    onNavigate={(tab) => navigate(`/admin/${tab}`)}
                                    notifications={notifications}
                                />
                            )}

                            {(activeAdminTab === 'teachers' || activeAdminTab === 'teacher-rbac') && (
                                <TeacherManagement 
                                    teachers={teachers}
                                    classes={classes}
                                    subjects={subjects}
                                    schedules={schedules}
                                    loading={loading}
                                    isSubAdmin={Boolean(currentUser?.is_sub_admin)}
                                    initialView={activeAdminTab === 'teacher-rbac' ? 'rbac' : 'directory'}
                                    onSaveTeacher={handleSaveTeacher}
                                    onDeleteTeacher={handleDeleteTeacher}
                                    onRefresh={() => refreshData(true)}
                                />
                            )}

                            {activeAdminTab === 'subjects' && (
                                <SubjectsMasterlistPage 
                                    allSubjects={subjects}
                                    isSubAdmin={Boolean(currentUser?.is_sub_admin)}
                                    onRefreshGlobalSubjects={() => refreshData(true)}
                                />
                            )}

                            {(activeAdminTab === 'students' || activeAdminTab === 'classrooms' || activeAdminTab === 'schedules') && (
                                <StudentProvisioningPage 
                                    pageMode={activeAdminTab}
                                    isSubAdmin={Boolean(currentUser?.is_sub_admin)}
                                    classes={classes}
                                    teachers={teachers}
                                    subjects={subjects}
                                    schedules={schedules}
                                    selectedClassroomId={selectedClassroomId}
                                    onSelectClassroom={(id) => {
                                        if (activeAdminTab === 'schedules') {
                                            navigate(id ? `/admin/schedules/${id}` : '/admin/schedules');
                                        } else {
                                            navigate(id ? `/admin/classrooms/${id}` : '/admin/classrooms');
                                        }
                                    }}
                                    onNavigate={(tab) => navigate(`/admin/${tab}`)}
                                    onRefreshData={() => refreshData(true)}
                                />
                            )}

                            {activeAdminTab === 'settings' && (
                                currentUser?.is_sub_admin ? (
                                    <AccessDeniedPage
                                        currentUser={currentUser}
                                        onNavigate={navigate}
                                    />
                                ) : (
                                    <AdminSettingsPage />
                                )
                            )}

                            {activeAdminTab === 'reports' && (
                                <ReportsPage 
                                    teachers={teachers}
                                    classes={classes}
                                    subjects={subjects}
                                />
                            )}

                            {activeAdminTab === 'notifications' && (
                                <NotificationLogsPage 
                                    notifications={notifications}
                                    loading={loading}
                                />
                            )}
                        </>
                    )}
                </main>
            </div>
        </div>
    );
}

export default function App() {
    return (
        <NotificationProvider>
            <AppContent />
        </NotificationProvider>
    );
}

const container = document.getElementById('app');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}
