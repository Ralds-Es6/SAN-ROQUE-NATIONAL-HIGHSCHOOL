import React, { useState, useEffect } from 'react';
import {
    ShieldCheck,
    Wrench,
    UserPlus,
    KeyRound,
    AlertTriangle,
    Megaphone,
    Trash2,
    CheckCircle2,
    Loader2,
    Ban,
    Check,
    Info,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../../components/notifications/notify';
import LoadingSpinner from '../../components/LoadingSpinner';

const SECTIONS = [
    { id: 'maintenance', title: 'Portal maintenance', desc: 'Toggles & login notice', icon: Wrench },
    { id: 'sub_admins', title: 'Sub-admin accounts', desc: 'Enrollment assistants', icon: UserPlus },
    { id: 'security', title: 'Admin password', desc: 'Update your password', icon: KeyRound },
];

export default function AdminSettingsPage() {
    const [activeSection, setActiveSection] = useState('maintenance');
    const [loading, setLoading] = useState(true);
    const [savingSettings, setSavingSettings] = useState(false);

    // Portal maintenance & dynamic login notice
    const [settings, setSettings] = useState({
        teacher_maintenance: false,
        student_maintenance: false,
        login_notice: '',
    });

    // Sub-admins
    const [subAdmins, setSubAdmins] = useState([]);
    const [creatingSubAdmin, setCreatingSubAdmin] = useState(false);
    const [subAdminForm, setSubAdminForm] = useState({
        name: '',
        email: '',
        password: '',
    });
    const [showSubAdminPass, setShowSubAdminPass] = useState(false);

    // Change password
    const [passwordForm, setPasswordForm] = useState({
        current_password: '',
        new_password: '',
        new_password_confirmation: '',
    });
    const [savingPassword, setSavingPassword] = useState(false);

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const data = await srnhsApi.getAdminSettings();
            if (data?.settings) {
                setSettings({
                    teacher_maintenance: Boolean(data.settings.teacher_maintenance),
                    student_maintenance: Boolean(data.settings.student_maintenance),
                    login_notice: data.settings.login_notice || '',
                });
            }
            setSubAdmins(Array.isArray(data?.sub_admins) ? data.sub_admins : []);
        } catch (err) {
            notify.error('Failed to Load Settings', err?.response?.data?.message || err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const handleSavePortalSettings = async (e) => {
        if (e) e.preventDefault();
        setSavingSettings(true);
        try {
            const res = await srnhsApi.updateAdminSettings(settings);
            if (res?.data) {
                setSettings({
                    teacher_maintenance: Boolean(res.data.teacher_maintenance),
                    student_maintenance: Boolean(res.data.student_maintenance),
                    login_notice: res.data.login_notice || '',
                });
            }
            notify.saveSuccess('Settings Saved', 'Portal maintenance and login notice have been updated.');
        } catch (err) {
            notify.error('Save Failed', err?.response?.data?.message || err.message);
        } finally {
            setSavingSettings(false);
        }
    };

    const handleCreateSubAdmin = async (e) => {
        e.preventDefault();
        setCreatingSubAdmin(true);
        try {
            const res = await srnhsApi.createSubAdmin(subAdminForm);
            notify.saveSuccess('Sub-Admin Created', res?.message || 'Sub-admin account created.');
            setSubAdminForm({ name: '', email: '', password: '' });
            await fetchSettings();
        } catch (err) {
            notify.error('Creation Failed', err?.response?.data?.message || err.message);
        } finally {
            setCreatingSubAdmin(false);
        }
    };

    const handleToggleSubAdminStatus = async (user) => {
        const nextStatus = user.account_status === 'suspended' ? 'active' : 'suspended';
        try {
            await srnhsApi.updateSubAdminStatus(user.id, nextStatus);
            notify.saveSuccess(
                'Status Updated',
                `${user.name} is now ${nextStatus === 'active' ? 'Active' : 'Suspended'}.`
            );
            await fetchSettings();
        } catch (err) {
            notify.error('Update Failed', err?.response?.data?.message || err.message);
        }
    };

    const handleDeleteSubAdmin = async (user) => {
        if (!window.confirm(`Remove sub-admin account for "${user.name}" (${user.email})?`)) return;
        try {
            await srnhsApi.deleteSubAdmin(user.id);
            notify.deleteSuccess('Sub-Admin Removed', `${user.name} has been removed.`);
            await fetchSettings();
        } catch (err) {
            notify.error('Delete Failed', err?.response?.data?.message || err.message);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (passwordForm.new_password !== passwordForm.new_password_confirmation) {
            notify.error('Password Mismatch', 'New password and confirmation do not match.');
            return;
        }
        setSavingPassword(true);
        try {
            await srnhsApi.changePassword(passwordForm);
            notify.saveSuccess('Password Updated', 'Your administrator password has been changed.');
            setPasswordForm({ current_password: '', new_password: '', new_password_confirmation: '' });
        } catch (err) {
            notify.error('Password Change Failed', err?.response?.data?.message || err.message);
        } finally {
            setSavingPassword(false);
        }
    };

    if (loading) {
        return <LoadingSpinner text="Loading admin settings..." />;
    }

    const anyMaintenanceOn = settings.teacher_maintenance || settings.student_maintenance;

    return (
        <div className="space-y-5">
            {/* Breadcrumb + Header */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Admin settings</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Admin settings
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            Control portal maintenance access, login announcements, and sub-admin accounts.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold self-start sm:self-auto">
                        <ShieldCheck size={13} />
                        <span>Super administrator</span>
                    </span>
                </div>
            </div>

            {/* 2-Column Left-Rail Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Navigation Rail (3 cols) */}
                <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl p-4 space-y-1">
                    {SECTIONS.map((sec) => {
                        const Icon = sec.icon;
                        const isActive = activeSection === sec.id;
                        return (
                            <button
                                key={sec.id}
                                type="button"
                                onClick={() => setActiveSection(sec.id)}
                                className={`w-full text-left px-3 py-3 rounded-lg transition-colors flex items-start gap-3 border-0 cursor-pointer ${
                                    isActive
                                        ? 'bg-[#EAF6F0] text-[#059669]'
                                        : 'bg-transparent hover:bg-slate-50 text-slate-700'
                                }`}
                            >
                                <Icon
                                    size={15}
                                    className={`mt-0.5 shrink-0 ${isActive ? 'text-[#059669]' : 'text-slate-400'}`}
                                />
                                <div className="min-w-0">
                                    <div className={`text-xs font-semibold ${isActive ? 'text-[#059669]' : 'text-slate-900'}`}>
                                        {sec.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">{sec.desc}</div>
                                </div>
                            </button>
                        );
                    })}

                    <div className="pt-4 mt-4 border-t border-slate-100 px-2 text-[11px] text-slate-400 leading-relaxed">
                        Only Super Administrators can view or modify these settings.
                    </div>
                </div>

                {/* Right Content Card (9 cols) */}
                <div className="lg:col-span-9 space-y-5">
                    {/* SECTION 1: Portal Maintenance & Dynamic Login Notice */}
                    {activeSection === 'maintenance' && (
                        <form onSubmit={handleSavePortalSettings} className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-6">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Portal maintenance &amp; login notice
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Temporarily disable Teacher or Student portal logins during maintenance and display a custom message on their login pages.
                                </p>
                            </div>

                            {/* Maintenance Toggle Switches */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Teacher Portal Toggle */}
                                <div className={`p-4 rounded-xl border transition-colors ${
                                    settings.teacher_maintenance
                                        ? 'bg-amber-50/70 border-amber-300'
                                        : 'bg-slate-50/60 border-slate-200/90'
                                }`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">
                                                Teacher portal maintenance
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-1 mb-0 leading-relaxed">
                                                Blocks teachers from signing in until turned off.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={settings.teacher_maintenance}
                                            onClick={() =>
                                                setSettings((prev) => ({
                                                    ...prev,
                                                    teacher_maintenance: !prev.teacher_maintenance,
                                                }))
                                            }
                                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-0 transition-colors ${
                                                settings.teacher_maintenance ? 'bg-amber-500' : 'bg-slate-300'
                                            }`}
                                        >
                                            <span
                                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                                                    settings.teacher_maintenance ? 'translate-x-5.5 ml-0.5' : 'translate-x-0.5'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                    <div className="mt-3">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                            settings.teacher_maintenance
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-emerald-50 text-emerald-700'
                                        }`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${
                                                settings.teacher_maintenance ? 'bg-amber-500' : 'bg-emerald-500'
                                            }`} />
                                            {settings.teacher_maintenance ? 'Maintenance ON (Login Blocked)' : 'Portal Active'}
                                        </span>
                                    </div>
                                </div>

                                {/* Student Portal Toggle */}
                                <div className={`p-4 rounded-xl border transition-colors ${
                                    settings.student_maintenance
                                        ? 'bg-amber-50/70 border-amber-300'
                                        : 'bg-slate-50/60 border-slate-200/90'
                                }`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">
                                                Student portal maintenance
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-1 mb-0 leading-relaxed">
                                                Blocks students from signing in until turned off.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={settings.student_maintenance}
                                            onClick={() =>
                                                setSettings((prev) => ({
                                                    ...prev,
                                                    student_maintenance: !prev.student_maintenance,
                                                }))
                                            }
                                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-0 transition-colors ${
                                                settings.student_maintenance ? 'bg-amber-500' : 'bg-slate-300'
                                            }`}
                                        >
                                            <span
                                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                                                    settings.student_maintenance ? 'translate-x-5.5 ml-0.5' : 'translate-x-0.5'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                    <div className="mt-3">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                            settings.student_maintenance
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-emerald-50 text-emerald-700'
                                        }`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${
                                                settings.student_maintenance ? 'bg-amber-500' : 'bg-emerald-500'
                                            }`} />
                                            {settings.student_maintenance ? 'Maintenance ON (Login Blocked)' : 'Portal Active'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Dynamic Login Message */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Dynamic login message (Teacher &amp; Student login pages)
                                </label>
                                <textarea
                                    rows={3}
                                    maxLength={500}
                                    value={settings.login_notice}
                                    onChange={(e) => setSettings((prev) => ({ ...prev, login_notice: e.target.value }))}
                                    placeholder="e.g. System is undergoing scheduled maintenance until 3:00 PM today. Please check back shortly."
                                    className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669] resize-y"
                                />
                                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                                    <span>
                                        Shown as a maintenance alert when maintenance is ON, or as an announcement banner when maintenance is OFF. Leave blank to hide.
                                    </span>
                                    <span className="tabular-nums shrink-0 ml-2">{settings.login_notice.length}/500</span>
                                </div>
                            </div>

                            {/* Live Preview */}
                            {(anyMaintenanceOn || settings.login_notice.trim()) && (
                                <div className="space-y-1.5">
                                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                        Login page banner preview
                                    </div>
                                    <div
                                        className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                                            anyMaintenanceOn
                                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                                : 'bg-[#EAF6F0] border-emerald-200 text-emerald-950'
                                        }`}
                                    >
                                        {anyMaintenanceOn ? (
                                            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                        ) : (
                                            <Megaphone size={16} className="text-[#059669] shrink-0 mt-0.5" />
                                        )}
                                        <div>
                                            <div className="font-bold">
                                                {anyMaintenanceOn ? 'System under maintenance' : 'School announcement'}
                                            </div>
                                            <div className="mt-0.5 leading-relaxed">
                                                {settings.login_notice.trim() ||
                                                    'This portal is currently under scheduled maintenance. Please try again later.'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                                <span className="text-[11px] text-slate-400">
                                    Administrators can always sign in even when maintenance mode is enabled.
                                </span>
                                <button
                                    type="submit"
                                    disabled={savingSettings}
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer"
                                >
                                    {savingSettings && <Loader2 size={14} className="animate-spin" />}
                                    <span>Save settings</span>
                                </button>
                            </div>
                        </form>
                    )}

                    {/* SECTION 2: Sub-Admin Accounts */}
                    {activeSection === 'sub_admins' && (
                        <div className="space-y-5">
                            {/* Create Sub-Admin Card */}
                            <form onSubmit={handleCreateSubAdmin} className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5">
                                <div className="pb-4 border-b border-slate-100">
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Create sub-admin account
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Sub-admins act as enrollment assistants. They can create and enroll new students (with a verification step) and view records, but cannot edit/delete profiles or access Admin settings.
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-[#EAF6F0] border border-emerald-200/80 text-xs text-emerald-950 flex items-start gap-2.5">
                                    <Info size={15} className="text-[#059669] shrink-0 mt-0.5" />
                                    <div className="space-y-0.5">
                                        <div className="font-semibold">Sub-admin permissions summary</div>
                                        <div className="text-[11px] text-emerald-900/80">
                                            <strong>Allowed:</strong> View Dashboard, Students, Teachers, Classes, Subjects, Timetables &middot; Create new students (with verify prompt) &middot; Enroll unassigned students.
                                            <br />
                                            <strong>Restricted:</strong> No Admin Settings &middot; Cannot edit, delete, or reset existing teachers, students, classes, subjects, or schedules.
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Full name *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={subAdminForm.name}
                                            onChange={(e) => setSubAdminForm((p) => ({ ...p, name: e.target.value }))}
                                            placeholder="e.g. Ana Reyes"
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Login email *
                                        </label>
                                        <input
                                            type="email"
                                            required
                                            value={subAdminForm.email}
                                            onChange={(e) => setSubAdminForm((p) => ({ ...p, email: e.target.value }))}
                                            placeholder="clerk@srnhs.edu.ph"
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Password *
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showSubAdminPass ? 'text' : 'password'}
                                                required
                                                minLength={6}
                                                value={subAdminForm.password}
                                                onChange={(e) => setSubAdminForm((p) => ({ ...p, password: e.target.value }))}
                                                placeholder="Min. 6 characters"
                                                className="w-full pl-3.5 pr-14 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowSubAdminPass((p) => !p)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                            >
                                                {showSubAdminPass ? 'Hide' : 'Show'}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={creatingSubAdmin}
                                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer"
                                    >
                                        {creatingSubAdmin && <Loader2 size={14} className="animate-spin" />}
                                        <span>Create sub-admin</span>
                                    </button>
                                </div>
                            </form>

                            {/* Sub-Admins Table */}
                            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
                                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-slate-900 m-0">
                                        Sub-admin accounts ({subAdmins.length})
                                    </h3>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">NAME</th>
                                                <th className="py-3 px-4">ROLE</th>
                                                <th className="py-3 px-4">STATUS</th>
                                                <th className="py-3 px-4 text-right">ACTIONS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {subAdmins.length === 0 ? (
                                                <tr>
                                                    <td colSpan={4} className="py-10 text-center text-slate-400">
                                                        No sub-admin accounts created yet.
                                                    </td>
                                                </tr>
                                            ) : (
                                                subAdmins.map((u) => {
                                                    const isSuspended = u.account_status === 'suspended';
                                                    return (
                                                        <tr key={u.id} className="hover:bg-slate-50/60">
                                                            <td className="py-3.5 px-4">
                                                                <div className="font-semibold text-slate-900">{u.name}</div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">{u.email}</div>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-slate-600">
                                                                Sub-admin &middot; Enrollment assistant
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                                    isSuspended
                                                                        ? 'bg-red-50 text-red-700 border border-red-200/80'
                                                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                                                }`}>
                                                                    <span className={`w-1.5 h-1.5 rounded-full ${isSuspended ? 'bg-red-500' : 'bg-emerald-500'}`} />
                                                                    {isSuspended ? 'Suspended' : 'Active'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleToggleSubAdminStatus(u)}
                                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer"
                                                                    >
                                                                        {isSuspended ? <Check size={12} /> : <Ban size={12} />}
                                                                        <span>{isSuspended ? 'Activate' : 'Suspend'}</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteSubAdmin(u)}
                                                                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer"
                                                                        title="Delete sub-admin"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION 3: Change Admin Password */}
                    {activeSection === 'security' && (
                        <form onSubmit={handleChangePassword} className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5 max-w-xl">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Change administrator password
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Use a strong password with at least 8 characters.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Current password *
                                    </label>
                                    <input
                                        type="password"
                                        required
                                        value={passwordForm.current_password}
                                        onChange={(e) => setPasswordForm((p) => ({ ...p, current_password: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        New password *
                                    </label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={passwordForm.new_password}
                                        onChange={(e) => setPasswordForm((p) => ({ ...p, new_password: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Confirm new password *
                                    </label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={passwordForm.new_password_confirmation}
                                        onChange={(e) => setPasswordForm((p) => ({ ...p, new_password_confirmation: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>
                            </div>

                            <div className="pt-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingPassword}
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer"
                                >
                                    {savingPassword ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                    <span>Update password</span>
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

