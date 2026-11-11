import React, { useState, useEffect } from 'react';
import {
    CalendarCheck,
    ShieldCheck,
    GraduationCap,
    BookOpen,
    Mail,
    Lock,
    Clock,
    Sparkles,
    ArrowRight,
    MapPin,
    BarChart3,
    CheckCircle2,
    X,
    LogIn,
    Info,
    Moon,
    Sun,
    Layers,
    FileText,
    Building2,
} from 'lucide-react';
import Alert from '../components/Alert';

export default function LandingPage({
    onNavigate,
    onQuickLogin,
    currentUser,
    onLogout,
    isDarkMode = false,
    onToggleDarkMode,
}) {
    const [scrolled, setScrolled] = useState(false);
    const [showStudentModal, setShowStudentModal] = useState(false);
    const [email, setEmail] = useState('student@srnhs.edu.ph');
    const [password, setPassword] = useState('password');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const handler = () => setScrolled(window.scrollY > 30);
        window.addEventListener('scroll', handler);
        return () => window.removeEventListener('scroll', handler);
    }, []);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && showStudentModal) {
                setShowStudentModal(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showStudentModal]);

    const handleStudentSubmit = async (e) => {
        if (e) e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (onQuickLogin) {
                await onQuickLogin({
                    email: email.trim(),
                    password,
                    expected_role: 'student',
                });
            } else {
                onNavigate('/student/dashboard');
            }
            setShowStudentModal(false);
        } catch (err) {
            const serverMsg = err.response?.data?.message || err.message;
            setError(serverMsg || 'Authentication failed. Please check your student credentials.');
        } finally {
            setLoading(false);
        }
    };

    const handleQuickFillStudent = (accountEmail = 'student@srnhs.edu.ph') => {
        setEmail(accountEmail);
        setPassword('password');
        setError(null);
    };

    return (
        <div
            className="landing-body"
            style={{
                background: isDarkMode ? '#000000' : '#022C22',
                color: '#F8FAFC',
                minHeight: '100vh',
            }}
        >
            {/* ── Top Navigation Bar ── */}
            <header
                className="landing-nav-glass"
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: 100,
                    padding: scrolled ? '0.75rem 1.5rem' : '1rem 1.5rem',
                    background: isDarkMode
                        ? 'rgba(9, 9, 11, 0.92)'
                        : scrolled
                        ? 'rgba(2, 44, 34, 0.94)'
                        : 'rgba(2, 44, 34, 0.85)',
                    transition: 'all 0.25s ease',
                }}
            >
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div
                            style={{
                                width: '42px',
                                height: '42px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #10B981 0%, #00563F 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid rgba(251, 191, 36, 0.6)',
                            }}
                        >
                            <GraduationCap size={21} color="#FFFFFF" />
                        </div>
                        <div>
                            <div className="text-sm font-extrabold text-white tracking-tight">
                                San Roque National High School
                            </div>
                            <div className="text-[11px] text-emerald-200 font-semibold">
                                DepEd School ID 303812 &bull; Zamboanga City
                            </div>
                        </div>
                    </div>

                    <nav className="hidden md:flex items-center gap-7 text-xs font-bold text-emerald-100/85">
                        <a href="#portals" className="hover:text-amber-300 transition-colors no-underline text-emerald-100">
                            Role Portals
                        </a>
                        <a href="#features" className="hover:text-amber-300 transition-colors no-underline text-emerald-100">
                            Key Features
                        </a>
                    </nav>

                    <div className="flex items-center gap-2.5">
                        {onToggleDarkMode && (
                            <button
                                type="button"
                                onClick={onToggleDarkMode}
                                title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
                                aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
                                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                            >
                                {isDarkMode ? <Sun size={16} color="#FDE047" /> : <Moon size={16} color="#A7F3D0" />}
                            </button>
                        )}

                        {currentUser ? (
                            <>
                                <button
                                    onClick={() => onNavigate(`/${currentUser.role}/dashboard`)}
                                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#022C22] font-extrabold text-xs border-0 cursor-pointer"
                                >
                                    Open Workspace
                                </button>
                                <button
                                    onClick={onLogout}
                                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs border border-white/15 cursor-pointer"
                                >
                                    Sign Out
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={() => onNavigate('/admin/login')}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-100 hover:text-white bg-white/5 hover:bg-white/10 border border-white/15 cursor-pointer transition-all"
                                >
                                    <ShieldCheck size={14} className="text-amber-300" />
                                    <span>Staff / Admin</span>
                                </button>
                                <button
                                    onClick={() => setShowStudentModal(true)}
                                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#022C22] font-extrabold text-xs border-0 cursor-pointer inline-flex items-center gap-1.5 shadow-md"
                                >
                                    <GraduationCap size={15} />
                                    <span>Student Login</span>
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </header>

            {/* ── Centered Institutional Hero Section ── */}
            <section
                className="landing-hero-bg"
                style={{
                    paddingTop: '8.5rem',
                    paddingBottom: '5rem',
                    position: 'relative',
                }}
            >
                <div className="max-w-5xl mx-auto px-6 text-center space-y-6">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/30 border border-amber-400/40 text-amber-300 text-xs font-extrabold tracking-wider uppercase">
                        <Sparkles size={13} />
                        <span>DepEd Region IX &bull; Division of Zamboanga City &bull; A.Y. 2026–2027</span>
                    </div>

                    <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight leading-tight m-0">
                        Class Scheduling &amp; Teaching Load Management System
                    </h1>

                    <p className="text-base text-emerald-100/85 leading-relaxed max-w-2xl mx-auto m-0">
                        Official academic scheduling platform for San Roque National High School supporting Grades 7–10 (DepEd MATATAG Curriculum) and Grades 11–12 (Senior High School), with automated 30-hour faculty workload validation and conflict-free classroom timetables.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setShowStudentModal(true)}
                            className="px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#022C22] font-black text-sm shadow-lg inline-flex items-center gap-2 cursor-pointer border-0 transition-all"
                        >
                            <GraduationCap size={18} />
                            <span>Student Portal Sign In</span>
                            <ArrowRight size={16} />
                        </button>

                        <button
                            type="button"
                            onClick={() => onNavigate('/teacher/login')}
                            className="px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm border border-emerald-400/30 inline-flex items-center gap-2 cursor-pointer transition-all"
                        >
                            <BookOpen size={17} className="text-emerald-300" />
                            <span>Teacher Portal</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onNavigate('/admin/login')}
                            className="px-5 py-3.5 rounded-2xl bg-[#022C22]/80 hover:bg-[#022C22] text-emerald-200 font-bold text-sm border border-emerald-500/35 inline-flex items-center gap-2 cursor-pointer transition-all"
                        >
                            <ShieldCheck size={17} className="text-amber-300" />
                            <span>Administrator Console</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 max-w-3xl mx-auto">
                        <div className="landing-card-glass p-4 rounded-2xl">
                            <div className="text-2xl font-black text-white">Grades 7–12</div>
                            <div className="text-xs font-semibold text-emerald-200 mt-0.5">
                                MATATAG JHS &amp; Senior High School
                            </div>
                        </div>
                        <div className="landing-card-glass p-4 rounded-2xl">
                            <div className="text-2xl font-black text-amber-300">30 Hrs/Week</div>
                            <div className="text-xs font-semibold text-emerald-200 mt-0.5">
                                DepEd Order No. 007 Workload Cap
                            </div>
                        </div>
                        <div className="landing-card-glass p-4 rounded-2xl">
                            <div className="text-2xl font-black text-emerald-300">Conflict-Free</div>
                            <div className="text-xs font-semibold text-emerald-200 mt-0.5">
                                Room, Teacher &amp; Section Validation
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Role Portal Cards Section ── */}
            <section
                id="portals"
                style={{
                    padding: '4.5rem 1.5rem',
                    background: isDarkMode ? '#050507' : '#03221A',
                    borderTop: '1px solid rgba(52, 211, 153, 0.16)',
                }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="text-center max-w-2xl mx-auto mb-10">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider mb-2.5">
                            <Building2 size={12} />
                            <span>Role-Based Access Gateways</span>
                        </div>
                        <h2 className="text-3xl font-black text-white tracking-tight m-0">
                            Select Your Portal
                        </h2>
                        <p className="text-sm text-emerald-200/75 mt-2 mb-0">
                            Dedicated portals for students, teachers, and school administrators.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="landing-card-glass p-7 rounded-3xl flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
                                        <GraduationCap size={25} />
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                                        Learner Access
                                    </span>
                                </div>
                                <h3 className="text-xl font-black text-white mb-2">Student Portal</h3>
                                <p className="text-xs text-emerald-100/80 leading-relaxed mb-5">
                                    View your daily class schedule, weekly classroom timetable, enrolled curriculum subjects, and homeroom adviser details.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowStudentModal(true)}
                                className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#022C22] font-black text-xs flex items-center justify-center gap-2 cursor-pointer border-0 transition-colors"
                            >
                                <span>Sign In as Student</span>
                                <ArrowRight size={15} />
                            </button>
                        </div>

                        <div className="landing-card-glass p-7 rounded-3xl flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-300/40 flex items-center justify-center text-emerald-300">
                                        <BookOpen size={24} />
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                                        Faculty Portal
                                    </span>
                                </div>
                                <h3 className="text-xl font-black text-white mb-2">Teacher Portal</h3>
                                <p className="text-xs text-emerald-100/80 leading-relaxed mb-5">
                                    Check your daily teaching periods, monitor your 30-hour weekly teaching load, and inspect assigned class section rosters.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onNavigate('/teacher/login')}
                                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer border-0 transition-colors"
                            >
                                <span>Sign In as Teacher</span>
                                <ArrowRight size={15} />
                            </button>
                        </div>

                        <div className="landing-card-glass p-7 rounded-3xl flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-300/40 flex items-center justify-center text-amber-300">
                                        <ShieldCheck size={24} />
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-emerald-200 text-[10px] font-black uppercase tracking-wider">
                                        System Control
                                    </span>
                                </div>
                                <h3 className="text-xl font-black text-white mb-2">Administrator Console</h3>
                                <p className="text-xs text-emerald-100/80 leading-relaxed mb-5">
                                    Manage the MATATAG &amp; SHS subject masterlist, configure classrooms and timetables, assign faculty loads, and export SF-7 reports.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onNavigate('/admin/login')}
                                className="w-full py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer border border-emerald-400/30 transition-colors"
                            >
                                <span>Sign In as Administrator</span>
                                <ArrowRight size={15} />
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Key Features Section ── */}
            <section
                id="features"
                style={{
                    padding: '4.5rem 1.5rem',
                    background: isDarkMode ? '#000000' : '#022C22',
                    borderTop: '1px solid rgba(52, 211, 153, 0.16)',
                }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="text-center max-w-2xl mx-auto mb-10">
                        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight m-0">
                            Built for DepEd School Scheduling Standards
                        </h2>
                        <p className="text-sm text-emerald-200/75 mt-2 mb-0">
                            Streamlining curriculum management, teacher load distribution, and section timetabling.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="landing-card-glass p-6 rounded-2xl">
                            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-4">
                                <CalendarCheck size={22} />
                            </div>
                            <h3 className="text-base font-extrabold text-white mb-2">
                                Conflict-Free Timetable Builder
                            </h3>
                            <p className="text-xs text-emerald-100/75 leading-relaxed m-0">
                                Automatically prevents room collisions, teacher double-booking, and overlapping section schedules across Monday to Friday.
                            </p>
                        </div>

                        <div className="landing-card-glass p-6 rounded-2xl">
                            <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-4">
                                <BarChart3 size={22} />
                            </div>
                            <h3 className="text-base font-extrabold text-white mb-2">
                                30-Hour DepEd Workload Tracking
                            </h3>
                            <p className="text-xs text-emerald-100/75 leading-relaxed m-0">
                                Real-time monitoring of faculty teaching loads against the 30-hour weekly DepEd limit with subject qualification checks.
                            </p>
                        </div>

                        <div className="landing-card-glass p-6 rounded-2xl">
                            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-4">
                                <FileText size={22} />
                            </div>
                            <h3 className="text-base font-extrabold text-white mb-2">
                                Printable SF-7 &amp; Master Reports
                            </h3>
                            <p className="text-xs text-emerald-100/75 leading-relaxed m-0">
                                Export and print official class schedules, teacher workload summaries, class rosters, and subject offerings.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Footer ── */}
            <footer
                style={{
                    background: '#011510',
                    borderTop: '1px solid rgba(52, 211, 153, 0.15)',
                    padding: '2.5rem 1.5rem',
                }}
            >
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
                            <GraduationCap size={18} />
                        </div>
                        <div>
                            <div className="text-xs font-extrabold text-white">
                                San Roque National High School &bull; DepEd School ID 303812
                            </div>
                            <div className="text-[11px] text-emerald-300/70 flex items-center gap-1.5">
                                <MapPin size={11} className="text-amber-400" />
                                <span>San Roque, Zamboanga City &bull; Division of Zamboanga City, Region IX</span>
                            </div>
                        </div>
                    </div>
                    <div className="text-[11px] text-emerald-300/60 font-semibold">
                        &copy; 2026 San Roque National High School &bull; Academic Year 2026–2027
                    </div>
                </div>
            </footer>

            {/* ── Student Quick-Login Modal ── */}
            {showStudentModal && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowStudentModal(false);
                    }}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 9999,
                        background: 'rgba(2, 44, 34, 0.78)',
                        backdropFilter: 'blur(10px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.5rem',
                    }}
                >
                    <div
                        style={{
                            background: 'linear-gradient(145deg, #033A2C 0%, #022C22 100%)',
                            border: '1px solid rgba(245, 158, 11, 0.45)',
                            borderRadius: '24px',
                            width: '100%',
                            maxWidth: '450px',
                            padding: '2.25rem 2rem',
                            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.65)',
                            position: 'relative',
                            color: '#FFFFFF',
                        }}
                    >
                        <button
                            onClick={() => setShowStudentModal(false)}
                            aria-label="Close login modal"
                            style={{
                                position: 'absolute',
                                top: '1.25rem',
                                right: '1.25rem',
                                background: 'rgba(255,255,255,0.08)',
                                border: '1px solid rgba(255,255,255,0.15)',
                                borderRadius: '10px',
                                width: '34px',
                                height: '34px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#CBD5E1',
                                cursor: 'pointer',
                            }}
                        >
                            <X size={18} />
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                            <div
                                style={{
                                    width: '56px',
                                    height: '56px',
                                    borderRadius: '16px',
                                    background: 'linear-gradient(135deg, #00563F 0%, #059669 100%)',
                                    border: '2px solid #F59E0B',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: '0.85rem',
                                }}
                            >
                                <BookOpen size={28} color="#FFFFFF" />
                            </div>
                            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.25rem', color: '#FFFFFF' }}>
                                Student Learner Portal
                            </h2>
                            <div style={{ fontSize: '0.78rem', color: '#A7F3D0' }}>
                                San Roque National High School &bull; DepEd Region IX
                            </div>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '0.75rem 1rem',
                                background: 'rgba(0, 86, 63, 0.35)',
                                borderRadius: '12px',
                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                marginBottom: '1.25rem',
                            }}
                        >
                            <Info size={18} color="#6EE7B7" style={{ flexShrink: 0 }} />
                            <div style={{ fontSize: '0.8rem', color: '#E2E8F0', lineHeight: 1.4 }}>
                                Sign in with your student credentials to view your class schedule, subjects, and section details.
                            </div>
                        </div>

                        {error && (
                            <div style={{ marginBottom: '1.25rem' }}>
                                <Alert type="danger" message={error} onClose={() => setError(null)} />
                            </div>
                        )}

                        <form onSubmit={handleStudentSubmit}>
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#CBD5E1', marginBottom: '0.4rem' }}>
                                    Student Email / LRN
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <Mail size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        placeholder="student@srnhs.edu.ph"
                                        style={{
                                            width: '100%',
                                            padding: '0.7rem 1rem 0.7rem 2.4rem',
                                            borderRadius: '10px',
                                            background: 'rgba(15, 23, 42, 0.7)',
                                            border: '1px solid rgba(255, 255, 255, 0.15)',
                                            color: '#FFFFFF',
                                            fontSize: '0.875rem',
                                            outline: 'none',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#CBD5E1', marginBottom: '0.4rem' }}>
                                    Password
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <Lock size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        placeholder="••••••••"
                                        style={{
                                            width: '100%',
                                            padding: '0.7rem 1rem 0.7rem 2.4rem',
                                            borderRadius: '10px',
                                            background: 'rgba(15, 23, 42, 0.7)',
                                            border: '1px solid rgba(255, 255, 255, 0.15)',
                                            color: '#FFFFFF',
                                            fontSize: '0.875rem',
                                            outline: 'none',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                style={{
                                    width: '100%',
                                    padding: '0.8rem',
                                    borderRadius: '12px',
                                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                    color: '#FFFFFF',
                                    fontWeight: 800,
                                    fontSize: '0.95rem',
                                    border: 'none',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    opacity: loading ? 0.7 : 1,
                                }}
                            >
                                <LogIn size={18} />
                                {loading ? 'Signing In...' : 'Sign In as Student'}
                            </button>
                        </form>

                        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                            <div style={{ fontSize: '0.72rem', color: '#94A3B8', textAlign: 'center', marginBottom: '0.5rem', fontWeight: 600 }}>
                                Demo Quick-Fill by Curriculum Level:
                            </div>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={() => handleQuickFillStudent('student@srnhs.edu.ph')}
                                    style={{
                                        background: 'rgba(255,255,255,0.08)',
                                        border: '1px solid rgba(255,255,255,0.15)',
                                        color: '#FBBF24',
                                        fontSize: '0.725rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        padding: '4px 8px',
                                        borderRadius: '6px',
                                    }}
                                >
                                    Junior High (Gr. 10)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleQuickFillStudent('j.garcia@srnhs.edu.ph')}
                                    style={{
                                        background: 'rgba(16, 185, 129, 0.12)',
                                        border: '1px solid rgba(16, 185, 129, 0.3)',
                                        color: '#34D399',
                                        fontSize: '0.725rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        padding: '4px 8px',
                                        borderRadius: '6px',
                                    }}
                                >
                                    Senior High (STEM Gr. 11)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleQuickFillStudent('b.mariano@srnhs.edu.ph')}
                                    style={{
                                        background: 'rgba(245, 158, 11, 0.14)',
                                        border: '1px solid rgba(245, 158, 11, 0.3)',
                                        color: '#FDE047',
                                        fontSize: '0.725rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        padding: '4px 8px',
                                        borderRadius: '6px',
                                    }}
                                >
                                    Senior High (TVL-ICT Gr. 11)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
