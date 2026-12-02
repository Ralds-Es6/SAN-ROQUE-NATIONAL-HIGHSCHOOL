import React from 'react';
import StandardModal from './StandardModal';
import { Loader2, AlertTriangle } from 'lucide-react';

/**
 * ConfirmationModal Component
 * Clean right-side confirmation drawer matching the San Roque NHS Figma UI/UX.
 */
export default function ConfirmationModal({
    isOpen,
    onClose,
    onConfirm,
    title = 'Confirm deletion',
    message = 'Are you sure you want to perform this action? This cannot be undone.',
    confirmLabel = 'Delete',
    cancelLabel = 'Cancel',
    confirmVariant = 'danger', // 'danger' | 'primary' | 'warning'
    isLoading = false,
}) {
    return (
        <StandardModal
            isOpen={isOpen}
            onClose={onClose}
            disableClose={isLoading}
            closeOnBackdrop={!isLoading}
            maxWidthClass="max-w-md"
            zIndexClass="z-[9998]"
            icon={AlertTriangle}
            eyebrow="Confirmation required"
            title={title}
            subtitle="Please review before continuing."
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoading}
                        className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white border-0 cursor-pointer disabled:opacity-50 transition-colors ${
                            confirmVariant === 'danger'
                                ? 'bg-red-600 hover:bg-red-700'
                                : 'bg-[#059669] hover:bg-[#047857]'
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 size={14} className="animate-spin" />
                                <span>Processing...</span>
                            </>
                        ) : (
                            <span>{confirmLabel}</span>
                        )}
                    </button>
                </>
            }
        >
            <div
                className={`p-4 rounded-lg border text-xs leading-relaxed ${
                    confirmVariant === 'danger'
                        ? 'bg-red-50/70 border-red-200 text-red-900'
                        : 'bg-[#EAF6F0] border-emerald-200/80 text-emerald-950'
                }`}
            >
                {message}
            </div>
        </StandardModal>
    );
}
