import React, { useState, useMemo, useEffect } from 'react';
import {
    ArrowLeft,
    User,
    Briefcase,
    BookOpen,
    Calendar,
    History,
    Search,
    Plus,
    Minus,
    Copy,
    Check,
    AlertCircle,
    Loader2,
    Trash2,
} from 'lucide-react';
import WeeklyTimetableGrid from '../schedules/WeeklyTimetableGrid';
import PhoneNumberInput, { isValidPhPhoneNumber, toFullPhPhoneNumber } from '../ui/PhoneNumberInput';

const DEPED_POSITIONS = [
    'Teacher I',
    'Teacher II',
    'Teacher III',
    'Master Teacher I',
    'Master Teacher II',
    'Head Teacher I',
    'Head Teacher II',
    'Head Teacher III',
    'Special Education Teacher',
    'Faculty Member',
];

const SPECIALIZATIONS = [
    'Mathematics',
    'Science',
    'English',
    'Filipino',
    'Araling Panlipunan',
    'MAPEH',
    'TLE / TVL',
    'Values Education',
    'Edukasyon sa Pagpapakatao (EsP)',
    'STEM Specialized',
    'ABM Specialized',
    'HUMSS Specialized',
    'General Education',
];

function getSubjectGrades(subj) {
    if (Array.isArray(subj?.grade_levels) && subj.grade_levels.length > 0) {
        return subj.grade_levels.map(Number);
    }
    return subj?.grade_level ? [Number(subj.grade_level)] : [];
}

function formatGradesLabel(subj) {
    const grades = getSubjectGrades(subj).sort((a, b) => a - b);
    if (grades.length === 0) return '—';
    if (grades.length === 4 && grades[0] === 7 && grades[3] === 10) return 'Grades 7–10';
    if (grades.length === 2 && grades[0] === 11 && grades[1] === 12) return 'Grades 11–12';
    return grades.map((g) => `Grade ${g}`).join(', ');
}

function resolveDeptMode(teacher) {
    const depts =
        Array.isArray(teacher?.departments) && teacher.departments.length > 0
            ? teacher.departments.map((d) => String(d).toUpperCase())
            : teacher?.department
            ? [String(teacher.department).toUpperCase()]
            : [Number(teacher?.assigned_grade_level || 7) >= 11 ? 'SHS' : 'JHS'];
    if (depts.includes('JHS') && depts.includes('SHS')) return 'DUAL';
    if (depts.includes('SHS')) return 'SHS';
    return 'JHS';
}

export default function ManageTeacherWorkspace({
    teacher,
    subjects = [],
    schedules = [],
    initialSection = 'account',
    onBack,
    onSave,
    onDelete,
}) {
    const mapInitialSection = (tab) => {
        if (tab === 'allocations' || tab === 'subjects') return 'subjects';
        if (tab === 'schedule' || tab === 'timetable') return 'timetable';
        if (tab === 'rbac' || tab === 'role') return 'role';
        if (tab === 'logs' || tab === 'history') return 'history';
        return 'account';
    };

    const [section, setSection] = useState(() => mapInitialSection(initialSection));
    const [showPassword, setShowPassword] = useState(false);
    const [showAdvancedPerms, setShowAdvancedPerms] = useState(false);
    const [subjectSearch, setSubjectSearch] = useState('');
    const [copiedId, setCopiedId] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [form, setForm] = useState(() => ({
        name: teacher?.name || '',
        email: teacher?.email || '',
        contact_number: teacher?.contact_number || '',
        password: '',
        departmentMode: resolveDeptMode(teacher),
        position: teacher?.position || 'Teacher I',
        specialization: teacher?.specialization || 'Mathematics',
        assigned_grade_level: Number(teacher?.assigned_grade_level || 7),
        max_classes_per_day: Number(teacher?.max_classes_per_day || 9),
        max_weekly_hours: Number(teacher?.max_weekly_hours || 30),
        qualified_subject_ids: Array.isArray(teacher?.qualified_subject_ids)
            ? teacher.qualified_subject_ids.map(Number)
            : [],
        permissions: {
            is_adviser_eligible: teacher?.permissions?.is_adviser_eligible ?? true,
            is_department_head: teacher?.permissions?.is_department_head ?? false,
            can_view_department_schedules: teacher?.permissions?.can_view_department_schedules ?? true,
        },
    }));

    useEffect(() => {
        if (!teacher) return;
        setForm({
            name: teacher.name || '',
            email: teacher.email || '',
            contact_number: teacher.contact_number || '',
            password: '',
            departmentMode: resolveDeptMode(teacher),
            position: teacher.position || 'Teacher I',
            specialization: teacher.specialization || 'Mathematics',
            assigned_grade_level: Number(teacher.assigned_grade_level || 7),
            max_classes_per_day: Number(teacher.max_classes_per_day || 9),
            max_weekly_hours: Number(teacher.max_weekly_hours || 30),
            qualified_subject_ids: Array.isArray(teacher.qualified_subject_ids)
                ? teacher.qualified_subject_ids.map(Number)
                : [],
            permissions: {
                is_adviser_eligible: teacher.permissions?.is_adviser_eligible ?? true,
                is_department_head: teacher.permissions?.is_department_head ?? false,
                can_view_department_schedules: teacher.permissions?.can_view_department_schedules ?? true,
            },
        });
    }, [teacher?.id]);

    const activeDepartments =
        form.departmentMode === 'DUAL'
            ? ['JHS', 'SHS']
            : form.departmentMode === 'SHS'
            ? ['SHS']
            : ['JHS'];

    const availableGrades =
        form.departmentMode === 'DUAL'
            ? [7, 8, 9, 10, 11, 12]
            : form.departmentMode === 'SHS'
            ? [11, 12]
            : [7, 8, 9, 10];

    const filteredSubjects = useMemo(() => {
        const q = subjectSearch.trim().toLowerCase();
        return (subjects || []).filter((subj) => {
            const grades = getSubjectGrades(subj);
            const matchesDept = grades.some(
                (g) =>
                    (g >= 7 && g <= 10 && activeDepartments.includes('JHS')) ||
                    (g >= 11 && g <= 12 && activeDepartments.includes('SHS'))
            );
            if (!matchesDept) return false;
            if (!q) return true;
            return (
                (subj.name || '').toLowerCase().includes(q) ||
                (subj.code || '').toLowerCase().includes(q)
            );
        });
    }, [subjects, activeDepartments, subjectSearch]);

    const teacherSchedules = useMemo(
        () => (schedules || []).filter((s) => Number(s.teacher_id) === Number(teacher?.id)),
        [schedules, teacher?.id]
    );

    const logs = Array.isArray(teacher?.rbac_logs) ? teacher.rbac_logs : [];

    const toggleSubject = (id) => {
        const numId = Number(id);
        setForm((prev) => {
            const exists = prev.qualified_subject_ids.includes(numId);
            return {
                ...prev,
                qualified_subject_ids: exists
                    ? prev.qualified_subject_ids.filter((x) => x !== numId)
                    : [...prev.qualified_subject_ids, numId],
            };
        });
    };

    const handleDepartmentChange = (mode) => {
        const nextGrade =
            mode === 'SHS'
                ? form.assigned_grade_level >= 11
                    ? form.assigned_grade_level
                    : 11
                : mode === 'JHS'
                ? form.assigned_grade_level <= 10
                    ? form.assigned_grade_level
                    : 7
                : form.assigned_grade_level;
        setForm((prev) => ({
            ...prev,
            departmentMode: mode,
            assigned_grade_level: nextGrade,
        }));
    };

    const handleSave = async () => {
        setError('');
        if (!form.name.trim() || !form.email.trim()) {
            setError('Full name and official email are required.');
            setSection('account');
            return;
        }
        if (form.contact_number.trim() && !isValidPhPhoneNumber(form.contact_number)) {
            setError('Please enter a valid 10-digit Philippine mobile number (e.g. +63 917 123 4567).');
            setSection('account');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                email: form.email.trim(),
                contact_number: form.contact_number.trim() ? toFullPhPhoneNumber(form.contact_number) : null,
                position: form.position,
                specialization: form.specialization,
                department: form.departmentMode === 'SHS' ? 'SHS' : 'JHS',
                departments: activeDepartments,
                is_dual_department: form.departmentMode === 'DUAL',
                assigned_grade_level: Number(form.assigned_grade_level),
                max_classes_per_day: Math.min(9, Math.max(1, Number(form.max_classes_per_day) || 9)),
                max_weekly_hours: Number(form.max_weekly_hours) || 30,
                qualified_subject_ids: form.qualified_subject_ids,
                permissions: form.permissions,
            };
            if (form.password.trim()) {
                payload.password = form.password.trim();
            }
            await onSave(payload, teacher.id);
            setForm((prev) => ({ ...prev, password: '' }));
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Unable to save teacher changes.');
        } finally {
            setSaving(false);
        }
    };

    const copyTeacherId = () => {
        const idStr = teacher?.uuid || teacher?.employee_id || '';
        if (!idStr) return;
        navigator.clipboard?.writeText(idStr);
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 1800);
    };

    const gradeRangeLabel =
        form.departmentMode === 'DUAL'
            ? 'Grades 7–12'
            : form.departmentMode === 'SHS'
            ? 'Grades 11–12'
            : 'Grades 7–10';

    const navItems = [
        { id: 'account', title: 'Account', desc: 'Login and identity', icon: User },
        { id: 'role', title: 'Academic role', desc: 'Department and workload', icon: Briefcase },
        {
            id: 'subjects',
            title: 'Subjects',
            desc: `${form.qualified_subject_ids.length} assigned`,
            icon: BookOpen,
        },
        {
            id: 'timetable',
            title: 'Timetable',
            desc: `${teacherSchedules.length} weekly ${teacherSchedules.length === 1 ? 'period' : 'periods'}`,
            icon: Calendar,
        },
        {
            id: 'history',
            title: 'History',
            desc: `${logs.length} activity ${logs.length === 1 ? 'log' : 'logs'}`,
            icon: History,
        },
    ];

    return (
        <div className="space-y-5">
            {/* Breadcrumb + Back Link + Header (Exact Add Teacher Hierarchy) */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <button
                        type="button"
                        onClick={onBack}
                        className="hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer text-slate-400"
                    >
                        Teachers
                    </button>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">{teacher?.name}</span>
                </div>

                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 p-0 cursor-pointer mb-2"
                >
                    <ArrowLeft size={13} />
                    <span>Teachers</span>
                </button>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            {form.name || teacher?.name}
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 mb-0">
                            {form.position} &middot; {form.specialization} &middot; Grade {form.assigned_grade_level}
                        </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium self-start sm:self-auto">
                        Active teacher
                    </span>
                </div>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* 2-Column Workspace Layout (Exact Match to Add Teacher) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Vertical Rail (3 cols) */}
                <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl p-4 space-y-1">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = section === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setSection(item.id)}
                                className={`w-full text-left px-3 py-3 rounded-lg transition-colors flex items-start gap-3 border-0 cursor-pointer ${
                                    isActive ? 'bg-[#EAF6F0]' : 'bg-transparent hover:bg-slate-50'
                                }`}
                            >
                                <Icon
                                    size={15}
                                    className={`mt-0.5 shrink-0 ${
                                        isActive ? 'text-[#059669]' : 'text-slate-400'
                                    }`}
                                />
                                <div className="min-w-0">
                                    <div
                                        className={`text-xs font-semibold ${
                                            isActive ? 'text-[#059669]' : 'text-slate-900'
                                        }`}
                                    >
                                        {item.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                        {item.desc}
                                    </div>
                                </div>
                            </button>
                        );
                    })}

                    <div className="pt-4 mt-4 border-t border-slate-100 px-2 text-[11px] text-slate-400 leading-relaxed">
                        Changes apply immediately when you click Save changes.
                    </div>
                </div>

                {/* Right Content Card (9 cols) */}
                <div className="lg:col-span-9 bg-white border border-slate-200/90 rounded-xl p-6">
                    {/* SECTION 1: Account */}
                    {section === 'account' && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Account information
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Update the teacher&apos;s school account and login details.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Full name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Teacher ID
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            readOnly
                                            disabled
                                            value={teacher?.uuid || teacher?.employee_id || '—'}
                                            className="w-full pl-3.5 pr-10 py-2.5 text-xs font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed"
                                        />
                                        <button
                                            type="button"
                                            onClick={copyTeacherId}
                                            title="Copy Teacher ID"
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#059669] bg-transparent border-0 cursor-pointer"
                                        >
                                            {copiedId ? <Check size={13} /> : <Copy size={13} />}
                                        </button>
                                    </div>
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        Assigned automatically and cannot be edited.
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Official email *
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={form.email}
                                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Teacher number *
                                    </label>
                                    <PhoneNumberInput
                                        required
                                        value={form.contact_number}
                                        onChange={(val) => setForm({ ...form, contact_number: val })}
                                        placeholder="917 123 4567"
                                    />
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        Format: +63 917 123 4567 (10 digits).
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Reset password (optional)
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        placeholder="Leave blank to keep current password"
                                        className="w-full pl-3.5 pr-16 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((p) => !p)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        {showPassword ? 'Hide' : 'Show'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION 2: Academic role */}
                    {section === 'role' && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Department &amp; academic role
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Configure this teacher&apos;s department scope, rank, and daily class cap.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-2">
                                    Department *
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {[
                                        { id: 'JHS', label: 'Junior high', sub: 'Grades 7–10' },
                                        { id: 'SHS', label: 'Senior high', sub: 'Grades 11–12' },
                                        { id: 'DUAL', label: 'Dual department', sub: 'Grades 7–12' },
                                    ].map((opt) => {
                                        const selected = form.departmentMode === opt.id;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => handleDepartmentChange(opt.id)}
                                                className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                                                    selected
                                                        ? 'bg-[#EAF6F0] border-[#059669]'
                                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                                                        selected ? 'border-[#059669]' : 'border-slate-300'
                                                    }`}
                                                >
                                                    {selected && (
                                                        <span className="w-2 h-2 rounded-full bg-[#059669]" />
                                                    )}
                                                </span>
                                                <div>
                                                    <div className="text-xs font-semibold text-slate-900">
                                                        {opt.label}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                                        {opt.sub}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Faculty rank *
                                    </label>
                                    <select
                                        value={form.position}
                                        onChange={(e) => setForm({ ...form, position: e.target.value })}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {DEPED_POSITIONS.map((pos) => (
                                            <option key={pos} value={pos}>{pos}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Specialization *
                                    </label>
                                    <select
                                        value={form.specialization}
                                        onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {SPECIALIZATIONS.map((spec) => (
                                            <option key={spec} value={spec}>{spec}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Primary grade level *
                                    </label>
                                    <select
                                        value={form.assigned_grade_level}
                                        onChange={(e) =>
                                            setForm({ ...form, assigned_grade_level: Number(e.target.value) })
                                        }
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {availableGrades.map((g) => (
                                            <option key={g} value={g}>Grade {g}</option>
                                        ))}
                                    </select>
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        Determines which grade level this teacher can teach and advise.
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Maximum classes per day *
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={9}
                                        value={form.max_classes_per_day}
                                        onChange={(e) =>
                                            setForm({ ...form, max_classes_per_day: Number(e.target.value) })
                                        }
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        Maximum allowed: 9 classes per day.
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowAdvancedPerms((p) => !p)}
                                    className="w-full flex items-center justify-between text-left bg-transparent border-0 p-0 cursor-pointer"
                                >
                                    <div>
                                        <div className="text-xs font-semibold text-slate-900">
                                            Advanced permissions
                                        </div>
                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                            Expand only when the teacher needs additional access.
                                        </div>
                                    </div>
                                    <span className="text-slate-400">
                                        {showAdvancedPerms ? <Minus size={16} /> : <Plus size={16} />}
                                    </span>
                                </button>

                                {showAdvancedPerms && (
                                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                                        {[
                                            { key: 'is_adviser_eligible', label: 'Eligible as class adviser' },
                                            { key: 'is_department_head', label: 'Department coordinator / head' },
                                            { key: 'can_view_department_schedules', label: 'Can view department schedules' },
                                        ].map((perm) => (
                                            <label
                                                key={perm.key}
                                                className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(form.permissions[perm.key])}
                                                    onChange={(e) =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            permissions: {
                                                                ...prev.permissions,
                                                                [perm.key]: e.target.checked,
                                                            },
                                                        }))
                                                    }
                                                    className="accent-[#059669]"
                                                />
                                                <span>{perm.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* SECTION 3: Subjects */}
                    {section === 'subjects' && (
                        <div className="space-y-4">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Subject assignments
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Choose the subjects this teacher is permitted to teach.
                                </p>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                <div className="relative flex-1">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        value={subjectSearch}
                                        onChange={(e) => setSubjectSearch(e.target.value)}
                                        placeholder="Search subject name or code"
                                        className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>
                                <div className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 shrink-0 text-center">
                                    {gradeRangeLabel}
                                </div>
                            </div>

                            <div className="rounded-lg border border-slate-200/90 overflow-hidden max-h-[360px] overflow-y-auto custom-scrollbar-minimal">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200/80 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="py-2.5 px-4 w-10" />
                                            <th className="py-2.5 px-3">SUBJECT</th>
                                            <th className="py-2.5 px-3">CODE</th>
                                            <th className="py-2.5 px-4 text-right">GRADE LEVEL</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredSubjects.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="py-8 text-center text-slate-400">
                                                    No matching subjects found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredSubjects.map((subj) => {
                                                const checked = form.qualified_subject_ids.includes(Number(subj.id));
                                                return (
                                                    <tr
                                                        key={subj.id}
                                                        onClick={() => toggleSubject(subj.id)}
                                                        className={`cursor-pointer transition-colors ${
                                                            checked ? 'bg-[#EAF6F0]' : 'hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <td className="py-2.5 px-4">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => {}}
                                                                className="accent-[#059669] cursor-pointer"
                                                            />
                                                        </td>
                                                        <td className="py-2.5 px-3 font-medium text-slate-900">
                                                            {subj.name}
                                                        </td>
                                                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                                                            {subj.code}
                                                        </td>
                                                        <td className="py-2.5 px-4 text-right text-slate-500 whitespace-nowrap">
                                                            {formatGradesLabel(subj)}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="flex items-center justify-between text-xs pt-1">
                                <span className="font-semibold text-[#059669]">
                                    {form.qualified_subject_ids.length} subject
                                    {form.qualified_subject_ids.length === 1 ? '' : 's'} selected
                                </span>
                                <span className="text-[11px] text-slate-400">
                                    {gradeRangeLabel}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* SECTION 4: Timetable */}
                    {section === 'timetable' && (
                        <div className="space-y-4">
                            <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Weekly timetable
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Read-only schedule live-synced from Classes &amp; sections.
                                    </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                    {teacherSchedules.length} period{teacherSchedules.length === 1 ? '' : 's'}
                                </span>
                            </div>

                            <WeeklyTimetableGrid
                                schedules={teacherSchedules}
                                perspective="teacher"
                                emptyTitle="No classes scheduled yet"
                                emptyDescription={`Assign ${form.name || 'this teacher'} to class periods inside Classes & sections to populate this weekly timetable.`}
                            />
                        </div>
                    )}

                    {/* SECTION 5: History */}
                    {section === 'history' && (
                        <div className="space-y-4">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Activity history
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Recent department, role, and subject updates for this teacher.
                                </p>
                            </div>

                            {logs.length === 0 ? (
                                <div className="py-10 text-center text-xs text-slate-400 rounded-lg border border-dashed border-slate-200">
                                    No activity recorded yet.
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {logs.map((log, idx) => (
                                        <div
                                            key={log.id || idx}
                                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                        >
                                            <div>
                                                <div className="font-semibold text-slate-900">
                                                    {log.summary || 'Account updated'}
                                                </div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">
                                                    By {log.actor_name || 'School administrator'}
                                                </div>
                                            </div>
                                            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                                                {log.created_at
                                                    ? new Date(log.created_at).toLocaleString()
                                                    : 'Recorded'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Action Footer Bar (Exact Match to Add Teacher) */}
            <div className="bg-white border border-slate-200/90 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        onClick={onBack}
                        className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                    >
                        Back
                    </button>

                    {onDelete && (
                        <button
                            type="button"
                            onClick={() => onDelete(teacher)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                        >
                            <Trash2 size={13} />
                            <span>Delete teacher</span>
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                >
                    {saving && <Loader2 size={14} className="animate-spin" />}
                    <span>{saving ? 'Saving...' : 'Save changes'}</span>
                </button>
            </div>
        </div>
    );
}

