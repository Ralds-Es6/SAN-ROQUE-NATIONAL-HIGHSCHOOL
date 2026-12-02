import React, { useState } from 'react';
import { KeyRound, AlertCircle, Loader2 } from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../notifications/notify';
import StandardModal from './StandardModal';

export default function FirstTimePasswordChangeModal({ isOpen, user, onSuccess }) {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (newPassword.length < 8) {
            setError('New password must be at least 8 characters long.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('New password and confirmation do not match.');
            return;
        }

        if (newPassword === currentPassword) {
            setError('Your new permanent password cannot be identical to your temporary password.');
            return;
        }

        setLoading(true);

        try {
            const res = await srnhsApi.changePassword({
                current_password: currentPassword,
                new_password: newPassword,
                new_password_confirmation: confirmPassword,
            });

            notify.saveSuccess(
                'Password updated',
                'Your permanent password is now active. Welcome to your San Roque National High School portal!'
            );

            if (onSuccess) {
                onSuccess(res.user);
            }
        } catch (err) {
            const serverMsg =
                err.response?.data?.message ||
                err.response?.data?.errors?.current_password?.[0] ||
                err.message;
            setError(serverMsg || 'Failed to update password. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <StandardModal
            isOpen={isOpen}
            disableClose={true}
            closeOnBackdrop={false}
            maxWidthClass="max-w-md"
            zIndexClass="z-[9999]"
            icon={KeyRound}
            eyebrow="First login · Security requirement"
            title="Set your permanent password"
            subtitle="Replace your temporary password before accessing your timetable."
            footer={
                <button
                    type="submit"
                    form="first-time-pw-form"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                >
                    {loading && <Loader2 size={14} className="animate-spin" />}
                    <span>{loading ? 'Securing account...' : 'Set password & continue'}</span>
                </button>
            }
        >
            <div className="p-3.5 rounded-lg bg-[#EAF6F0] border border-emerald-200/80 text-xs text-emerald-950 leading-relaxed">
                <strong>Welcome, {user?.name || 'Student'}.</strong> Your account was created with a temporary password. Create a private permanent password to continue.
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{error}</span>
                </div>
            )}

            <form id="first-time-pw-form" onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Current temporary password *
                    </label>
                    <input
                        type="password"
                        required
                        placeholder="Enter temporary password provided by admin"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        New permanent password *
                    </label>
                    <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Minimum 8 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    />
                    <div className="text-[11px] text-slate-400 mt-1">
                        Must be at least 8 characters and kept private.
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Confirm permanent password *
                    </label>
                    <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Re-type new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    />
                </div>
            </form>
        </StandardModal>
    );
}
