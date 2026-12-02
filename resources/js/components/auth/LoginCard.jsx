import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    AlertCircle,
    AlertTriangle,
    Megaphone,
    Loader2,
    Lock,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';

export default function LoginCard({
    role = 'student',
    workspaceEyebrow = 'YOUR WORKSPACE',
    heroTitle = 'A clearer view of your school day.',
    heroSubtitle = 'Manage your schedule and stay in sync.',
    highlights = [],
    portalBadge = 'PORTAL',
    title = 'Sign in',
    subtitle = 'Use the account provided by your school.',
    emailLabel = 'Email address',
    emailPlaceholder = 'Enter your email',
    submitLabel = 'Sign in',
    submitCaption = '',
    bottomFootnote = 'Restricted portal · San Roque National High School',
    onLogin,
    onNavigatePortal,
}) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [portalStatus, setPortalStatus] = useState({
        teacher_maintenance: false,
        student_maintenance: false,
        login_notice: '',
    });

    useEffect(() => {
        if (role !== 'teacher' && role !== 'student') return;
        let cancelled = false;
        srnhsApi
            .getPortalStatus()
            .then((data) => {
                if (!cancelled && data) {
                    setPortalStatus({
                        teacher_maintenance: Boolean(data.teacher_maintenance),
                        student_maintenance: Boolean(data.student_maintenance),
                        login_notice: data.login_notice || '',
                    });
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [role]);

    const isUnderMaintenance =
        (role === 'teacher' && portalStatus.teacher_maintenance) ||
        (role === 'student' && portalStatus.student_maintenance);
    const dynamicNotice = (portalStatus.login_notice || '').trim();

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await onLogin({
                email: email.trim(),
                password,
                expected_role: role,
            });
        } catch (err) {
            const serverMsg = err.response?.data?.message || err.message;
            setError(serverMsg || 'Authentication failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
            {/* ── Left Panel: Deep Forest Green Institutional Panel ── */}
            <div className="lg:col-span-5 bg-[#022C22] text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-12 flex flex-col justify-between">
                <div>
                    <div className="pb-6 border-b border-white/10">
                        <div className="text-lg font-extrabold tracking-tight text-white leading-none">
                            SAN ROQUE
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/75 mt-1">
                            NATIONAL HIGH SCHOOL
                        </div>
                    </div>

                    <div className="mt-10 lg:mt-16 space-y-4">
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-emerald-300/80">
                            {workspaceEyebrow}
                        </div>

                        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.12] text-white m-0">
                            {heroTitle}
                        </h1>

                        <p className="text-sm text-emerald-100/75 leading-relaxed max-w-sm m-0">
                            {heroSubtitle}
                        </p>
                    </div>

                    {highlights.length > 0 && (
                        <div className="mt-10 divide-y divide-white/10 border-t border-white/10">
                            {highlights.map((item, idx) => (
                                <div key={idx} className="py-3.5 flex items-center gap-4 text-xs sm:text-[13px]">
                                    <span className="text-[11px] font-semibold text-emerald-300/75 tabular-nums w-5">
                                        {String(idx + 1).padStart(2, '0')}
                                    </span>
                                    <span className="font-medium text-emerald-50">{item}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="mt-10 pt-6 border-t border-white/10 space-y-1">
                    <div className="text-xs font-semibold text-emerald-100/90">
                        A.Y. 2026–2027 &middot; Grades 7–12
                    </div>
                    <div className="text-[11px] text-emerald-200/65">
                        DepEd Region IX &middot; Zamboanga City
                    </div>
                    <div className="text-[11px] text-emerald-200/65">
                        School ID 303812
                    </div>
                </div>
            </div>

            {/* ── Right Panel: Clean White Sign-In Form ── */}
            <div className="lg:col-span-7 flex flex-col justify-between px-6 py-8 sm:px-12 sm:py-10 lg:px-16">
                <div>
                    <button
                        type="button"
                        onClick={() => onNavigatePortal && onNavigatePortal('/')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer bg-transparent border-0 p-0"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to school home</span>
                    </button>
                </div>

                <div className="w-full max-w-[400px] mx-auto my-10">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#059669] mb-2">
                        {portalBadge}
                    </div>

                    <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight m-0">
                        {title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1.5 mb-7">
                        {subtitle}
                    </p>

                    {isUnderMaintenance && (
                        <div
                            role="alert"
                            className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5"
                        >
                            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <div className="font-bold">System under maintenance</div>
                                <p className="m-0 mt-0.5 leading-relaxed">
                                    {dynamicNotice ||
                                        `The ${role === 'teacher' ? 'Teacher' : 'Student'} Portal is currently under scheduled maintenance. Please check back later.`}
                                </p>
                            </div>
                        </div>
                    )}

                    {!isUnderMaintenance && dynamicNotice && (role === 'teacher' || role === 'student') && (
                        <div className="mb-5 p-3.5 rounded-xl bg-[#EAF6F0] border border-emerald-200 text-emerald-950 text-xs flex items-start gap-2.5">
                            <Megaphone size={15} className="text-[#059669] shrink-0 mt-0.5" />
                            <div>
                                <div className="font-bold">School notice</div>
                                <p className="m-0 mt-0.5 leading-relaxed">{dynamicNotice}</p>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div
                            role="alert"
                            className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2"
                        >
                            <AlertCircle size={15} className="shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label
                                htmlFor="auth-email"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                {emailLabel}
                            </label>
                            <input
                                id="auth-email"
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder={emailPlaceholder}
                                autoComplete="username"
                                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-500/15 transition-all"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="auth-password"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    id="auth-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    className="w-full pl-3.5 pr-16 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-500/15 transition-all"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                >
                                    {showPassword ? 'Hide' : 'Show'}
                                </button>
                            </div>
                        </div>

                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={loading || isUnderMaintenance}
                                className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer border-0 flex items-center justify-center gap-2"
                            >
                                {isUnderMaintenance ? (
                                    <span>Portal under maintenance</span>
                                ) : loading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Signing in...</span>
                                    </>
                                ) : (
                                    <span>{submitLabel}</span>
                                )}
                            </button>
                        </div>

                        {submitCaption && (
                            <p className="text-[11px] text-slate-500 pt-0.5 m-0">
                                {submitCaption}
                            </p>
                        )}
                    </form>

                    <div className="mt-7 pt-6 border-t border-slate-200/80">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            <Lock size={13} className="text-slate-500" />
                            <span>Keep your account private</span>
                        </div>
                        <p className="text-[11.5px] text-slate-500 leading-relaxed mt-1 mb-0">
                            Do not share your password. Sign out after using a shared computer.
                        </p>
                    </div>
                </div>

                <div className="w-full max-w-[400px] mx-auto text-[11px] text-slate-400">
                    {bottomFootnote}
                </div>
            </div>
        </div>
    );
}
