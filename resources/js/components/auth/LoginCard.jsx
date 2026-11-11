import React, { useState } from 'react';
import {
    Lock,
    Mail,
    ArrowLeft,
    LogIn,
    Eye,
    EyeOff,
    AlertCircle,
    Info,
    Loader2,
    GraduationCap,
} from 'lucide-react';

export default function LoginCard({
    role = 'admin',
    title = 'Sign in',
    subtitle = 'Enter your credentials to access your portal.',
    emailLabel = 'Email address',
    emailPlaceholder = 'user@srnhs.edu.ph',
    defaultEmail = '',
    defaultPassword = 'password',
    submitLabel = 'Sign in',
    notice,
    noticeText,
    onLogin,
    onNavigatePortal,
}) {
    const [email, setEmail] = useState(defaultEmail);
    const [password, setPassword] = useState(defaultEmail ? defaultPassword : '');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const resolvedNotice = notice || noticeText;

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

    const roleTabs = [
        { key: 'admin', label: 'Admin', path: '/admin/login' },
        { key: 'teacher', label: 'Teacher', path: '/teacher/login' },
        { key: 'student', label: 'Student', path: '/student/login' },
    ];

    return (
        <div className="auth-page">
            <div className="auth-shell">
                {/* Brand Header */}
                <div className="auth-brand">
                    <div
                        className="auth-logo"
                        style={{
                            background: 'linear-gradient(135deg, #10B981 0%, #00563F 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFFFFF',
                        }}
                    >
                        <GraduationCap size={22} />
                    </div>
                    <div className="auth-brand-text">
                        <span className="auth-brand-name">San Roque National High School</span>
                        <span className="auth-brand-sub">Automated Teacher Scheduling System</span>
                    </div>
                </div>

                {/* Auth Card */}
                <div className="auth-card">
                    {/* Role Switcher Tabs */}
                    <div className="auth-tabs" role="tablist" aria-label="Select portal role">
                        {roleTabs.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={role === tab.key}
                                className={`auth-tab ${role === tab.key ? 'active' : ''}`}
                                onClick={() => onNavigatePortal && onNavigatePortal(tab.path)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Heading */}
                    <div className="auth-heading">
                        <h1>{title}</h1>
                        <p>{subtitle}</p>
                    </div>

                    {/* Error Alert */}
                    {error && (
                        <div className="auth-error" role="alert">
                            <AlertCircle size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="auth-form">
                        <div className="auth-field">
                            <label htmlFor="auth-email">{emailLabel}</label>
                            <div className="auth-input-wrap">
                                <Mail size={16} className="auth-input-icon" />
                                <input
                                    id="auth-email"
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder={emailPlaceholder}
                                    autoComplete="username"
                                />
                            </div>
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-password">Password</label>
                            <div className="auth-input-wrap">
                                <Lock size={16} className="auth-input-icon" />
                                <input
                                    id="auth-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className="auth-input-action"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <button type="submit" disabled={loading} className="auth-submit">
                            {loading ? (
                                <>
                                    <Loader2 size={17} className="auth-spin" />
                                    <span>Signing in...</span>
                                </>
                            ) : (
                                <>
                                    <LogIn size={17} />
                                    <span>{submitLabel}</span>
                                </>
                            )}
                        </button>
                    </form>

                    {/* Optional Notice */}
                    {resolvedNotice && (
                        <div className="auth-notice">
                            <Info size={15} />
                            <span>{resolvedNotice}</span>
                        </div>
                    )}
                </div>

                {/* Footer Links */}
                <div className="auth-footer">
                    <button
                        type="button"
                        onClick={() => onNavigatePortal && onNavigatePortal('/')}
                        className="auth-link"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to home</span>
                    </button>
                    <span>DepEd Region IX &bull; Zamboanga City</span>
                </div>
            </div>
        </div>
    );
}
