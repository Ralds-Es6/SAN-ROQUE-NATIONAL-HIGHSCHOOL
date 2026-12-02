/**
 * Resolve a student's canonical enrollment status from API payloads.
 * Backend stores the status on `user.account_status` and exposes `enrollment_status` / `account_status`.
 */
export function getStudentEnrollmentStatus(student) {
    if (!student) return 'active';
    const raw =
        student.user?.account_status ||
        student.enrollment_status ||
        student.account_status ||
        student.status ||
        'active';
    return String(raw).toLowerCase();
}

/**
 * Return display label, badge Tailwind classes, and Badge variant for a student's enrollment status.
 */
export function getEnrollmentStatusMeta(student, hasClass = true) {
    const status = getStudentEnrollmentStatus(student);

    switch (status) {
        case 'transferred':
            return {
                code: 'transferred',
                label: 'Transferred Out',
                dotClass: 'bg-amber-500',
                badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200/80',
                textClass: 'text-amber-700',
                variant: 'warning',
            };
        case 'dropped':
            return {
                code: 'dropped',
                label: 'Dropped / Inactive',
                dotClass: 'bg-slate-400',
                badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
                textClass: 'text-slate-600',
                variant: 'secondary',
            };
        case 'suspended':
            return {
                code: 'suspended',
                label: 'Suspended',
                dotClass: 'bg-red-500',
                badgeClass: 'bg-red-50 text-red-700 border border-red-200/80',
                textClass: 'text-red-700',
                variant: 'danger',
            };
        case 'active':
        default:
            if (!hasClass) {
                return {
                    code: 'unassigned',
                    label: 'Unassigned',
                    dotClass: 'bg-sky-500',
                    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200/80',
                    textClass: 'text-sky-700',
                    variant: 'info',
                };
            }
            return {
                code: 'active',
                label: 'Enrolled',
                dotClass: 'bg-emerald-500',
                badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
                textClass: 'text-[#059669]',
                variant: 'success',
            };
    }
}

