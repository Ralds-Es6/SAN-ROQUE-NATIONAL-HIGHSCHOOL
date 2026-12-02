import React, { useState, useMemo } from 'react';
import {
    ArrowLeft,
    Check,
    Plus,
    Minus,
    Search,
    AlertCircle,
    Loader2,
} from 'lucide-react';
import PhoneNumberInput, { isValidPhPhoneNumber, toFullPhPhoneNumber } from '../ui/PhoneNumberInput';
import { emailsMatch, getEmailTypoSuggestion } from '../../utils/emailValidation';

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
    'STEM Specialized',
    'ABM Specialized',
    'HUMSS Specialized',
];

const STEPS = [
    { id: 1, title: 'Account', desc: 'Login and identity' },
    { id: 2, title: 'Academic role', desc: 'Department and workload' },
    { id: 3, title: 'Subjects', desc: 'Assigned teaching subjects' },
    { id: 4, title: 'Review', desc: 'Confirm teacher details' },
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

export default function AddTeacherWizard({ subjects = [], onCancel, onSubmit }) {
    const [step, setStep] = useState(1);
    const [showPassword, setShowPassword] = useState(false);
    const [showAdvancedPerms, setShowAdvancedPerms] = useState(false);
    const [subjectSearch, setSubjectSearch] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const [form, setForm] = useState({
        name: '',
        email: '',
        confirm_email: '',
        contact_number: '',
        password: 'password123',
        departmentMode: 'JHS', // 'JHS' | 'SHS' | 'DUAL'
        position: 'Teacher I',
        specialization: 'Mathematics',
        assigned_grade_level: 7,
        max_classes_per_day: 9,
        max_weekly_hours: 30,
        qualified_subject_ids: [],
        permissions: {
            is_adviser_eligible: true,
            is_department_head: false,
            can_view_department_schedules: true,
        },
    });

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

    const selectedSubjectObjects = useMemo(() => {
        const idSet = new Set(form.qualified_subject_ids.map(Number));
        return (subjects || []).filter((s) => idSet.has(Number(s.id)));
    }, [subjects, form.qualified_subject_ids]);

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
        const nextGrade = mode === 'SHS' ? 11 : 7;
        setForm((prev) => ({
            ...prev,
            departmentMode: mode,
            assigned_grade_level: nextGrade,
        }));
    };

    const handleNext = () => {
        setError('');
        if (step === 1) {
            if (!form.name.trim() || !form.email.trim() || !form.confirm_email.trim() || !form.contact_number.trim() || !form.password.trim()) {
                setError('Please enter full name, official email, confirm email, teacher number, and initial password.');
                return;
            }
            if (!emailsMatch(form.email, form.confirm_email)) {
                setError('Official email and Confirm email do not match.');
                return;
            }
            if (!isValidPhPhoneNumber(form.contact_number)) {
                setError('Please enter a valid 10-digit Philippine mobile number (e.g. +63 917 123 4567).');
                return;
            }
        }
        setStep((s) => Math.min(4, s + 1));
    };

    const handleCreate = async () => {
        setError('');
        setSubmitting(true);
        try {
            await onSubmit({
                name: form.name.trim(),
                email: form.email.trim(),
                contact_number: toFullPhPhoneNumber(form.contact_number),
                password: form.password,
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
                status: 'active',
            });
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Unable to create teacher account.');
        } finally {
            setSubmitting(false);
        }
    };

    const deptLabel =
        form.departmentMode === 'DUAL'
            ? 'Dual department'
            : form.departmentMode === 'SHS'
            ? 'Senior high school'
            : 'Junior high school';

    const gradeRangeLabel =
        form.departmentMode === 'DUAL'
            ? 'Grades 7–12'
            : form.departmentMode === 'SHS'
            ? 'Grades 11–12'
            : 'Grades 7–10';

    return (
        <div className="space-y-5">
            {/* Breadcrumb + Back Link + Header */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Teachers</span>
                </div>

                <button
                    type="button"
                    onClick={onCancel}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 p-0 cursor-pointer mb-2"
                >
                    <ArrowLeft size={13} />
                    <span>Teachers</span>
                </button>

                <div className="flex items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Add teacher
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 mb-0">New teacher &middot; Draft</p>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                        Step {step} of 4
                    </span>
                </div>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* 2-Column Wizard Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Vertical Step Rail (3 cols) */}
                <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-xl p-4 space-y-1">
                    {STEPS.map((s) => {
                        const isActive = step === s.id;
                        const isDone = step > s.id;

                        return (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => s.id <= step && setStep(s.id)}
                                className={`w-full text-left px-3 py-3 rounded-lg transition-colors flex items-start gap-3 border-0 ${
                                    isActive
                                        ? 'bg-[#EAF6F0] cursor-default'
                                        : isDone
                                        ? 'bg-transparent hover:bg-slate-50 cursor-pointer'
                                        : 'bg-transparent cursor-default opacity-70'
                                }`}
                            >
                                <span
                                    className={`text-xs font-bold mt-0.5 w-4 shrink-0 flex items-center justify-center ${
                                        isActive || isDone ? 'text-[#059669]' : 'text-slate-400'
                                    }`}
                                >
                                    {isDone ? <Check size={14} strokeWidth={2.5} /> : s.id}
                                </span>
                                <div className="min-w-0">
                                    <div
                                        className={`text-xs font-semibold ${
                                            isActive ? 'text-[#059669]' : 'text-slate-900'
                                        }`}
                                    >
                                        {s.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                        {s.desc}
                                    </div>
                                </div>
                            </button>
                        );
                    })}

                    <div className="pt-4 mt-4 border-t border-slate-100 px-2 text-[11px] text-slate-400 leading-relaxed">
                        Changes are saved when you create the teacher.
                    </div>
                </div>

                {/* Right Step Content Card (9 cols) */}
                <div className="lg:col-span-9 bg-white border border-slate-200/90 rounded-xl p-6">
                    {/* STEP 1: Account Information */}
                    {step === 1 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Account information
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Enter the teacher&apos;s school account and identity details.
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
                                        placeholder="Maria Clara Santos"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Teacher ID
                                    </label>
                                    <input
                                        type="text"
                                        readOnly
                                        disabled
                                        value="Generated when created"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed"
                                    />
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        A unique ID will be assigned automatically.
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
                                        onCopy={(e) => e.preventDefault()}
                                        onCut={(e) => e.preventDefault()}
                                        placeholder="teacher.maria@gmail.com"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                    {(() => {
                                        const suggestion = getEmailTypoSuggestion(form.email);
                                        if (suggestion) {
                                            return (
                                                <div className="text-[11px] text-amber-700 mt-1">
                                                    Did you mean{' '}
                                                    <button
                                                        type="button"
                                                        onClick={() => setForm({ ...form, email: suggestion })}
                                                        className="font-semibold underline text-amber-800 bg-transparent border-0 p-0 cursor-pointer"
                                                    >
                                                        {suggestion}
                                                    </button>
                                                    ?
                                                </div>
                                            );
                                        }
                                        return (
                                            <div className="text-[11px] text-slate-400 mt-1">
                                                Use the official DepEd or school portal email.
                                            </div>
                                        );
                                    })()}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Confirm official email *
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        autoComplete="off"
                                        value={form.confirm_email}
                                        onChange={(e) => setForm({ ...form, confirm_email: e.target.value })}
                                        onPaste={(e) => e.preventDefault()}
                                        onDrop={(e) => e.preventDefault()}
                                        onCopy={(e) => e.preventDefault()}
                                        onCut={(e) => e.preventDefault()}
                                        placeholder="Re-enter official email"
                                        className={`w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border rounded-lg outline-none ${
                                            form.confirm_email && !emailsMatch(form.email, form.confirm_email)
                                                ? 'border-red-300 focus:border-red-500'
                                                : 'border-slate-200 focus:border-[#059669]'
                                        }`}
                                    />
                                    {form.confirm_email && (
                                        <div
                                            className={`text-[11px] font-medium mt-1 ${
                                                emailsMatch(form.email, form.confirm_email)
                                                    ? 'text-[#059669]'
                                                    : 'text-red-600'
                                            }`}
                                        >
                                            {emailsMatch(form.email, form.confirm_email)
                                                ? 'Emails match'
                                                : 'Emails do not match'}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                                        Format: +63 917 123 4567 (10 digits, PH mobile number).
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Initial password *
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            value={form.password}
                                            onChange={(e) => setForm({ ...form, password: e.target.value })}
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
                                    <div className="text-[11px] text-slate-400 mt-1">
                                        Share the initial password securely with the teacher.
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: Department & Academic Role */}
                    {step === 2 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Department &amp; academic role
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Choose the teacher&apos;s department and teaching scope.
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

                            {/* Collapsible Advanced Permissions */}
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

                    {/* STEP 3: Subject Assignments */}
                    {step === 3 && (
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

                            <div className="rounded-lg border border-slate-200/90 overflow-hidden max-h-[340px] overflow-y-auto custom-scrollbar-minimal">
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
                                    MATATAG &middot; {deptLabel}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: Review Teacher Details */}
                    {step === 4 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Review teacher details
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Check the draft before creating the teacher account.
                                </p>
                            </div>

                            {/* Account Summary */}
                            <div className="pb-4 border-b border-slate-100">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold text-slate-900">Account</span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            FULL NAME
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.name}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            OFFICIAL EMAIL
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.email}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            TEACHER NUMBER
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.contact_number}</div>
                                    </div>
                                </div>
                                <div className="text-[11px] text-slate-400 mt-2.5">
                                    Teacher ID: generated on creation &middot; Initial password: ••••••••••••
                                </div>
                            </div>

                            {/* Academic Role Summary */}
                            <div className="pb-4 border-b border-slate-100">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold text-slate-900">Academic role</span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(2)}
                                        className="text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            DEPARTMENT
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{deptLabel}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            FACULTY RANK
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.position}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            SPECIALIZATION
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.specialization}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            PRIMARY GRADE
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">
                                            Grade {form.assigned_grade_level}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            DAILY CLASS LIMIT
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">
                                            {form.max_classes_per_day} classes
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Subjects Summary */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold text-slate-900">Subjects</span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(3)}
                                        className="text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-start gap-4">
                                    <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                        {selectedSubjectObjects.length} subject
                                        {selectedSubjectObjects.length === 1 ? '' : 's'} selected
                                    </span>

                                    <div className="flex-1 space-y-2">
                                        {selectedSubjectObjects.length === 0 ? (
                                            <div className="text-xs text-slate-400">
                                                No subjects selected yet (can be assigned later).
                                            </div>
                                        ) : (
                                            selectedSubjectObjects.map((s) => (
                                                <div key={s.id}>
                                                    <div className="text-xs font-semibold text-slate-900">
                                                        {s.name}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400">
                                                        {s.code} &middot; {formatGradesLabel(s)} &middot; {s.curriculum_version || 'MATATAG'}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Action Footer Bar (Matches Figma) */}
            <div className="bg-white border border-slate-200/90 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                >
                    Cancel
                </button>

                <div className="flex items-center gap-2.5">
                    {step > 1 && (
                        <button
                            type="button"
                            onClick={() => setStep((s) => Math.max(1, s - 1))}
                            className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                        >
                            Back
                        </button>
                    )}

                    {step < 4 ? (
                        <button
                            type="button"
                            onClick={handleNext}
                            className="px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                        >
                            {step === 1
                                ? 'Continue'
                                : step === 2
                                ? 'Continue to subjects'
                                : 'Continue to review'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleCreate}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                        >
                            {submitting && <Loader2 size={14} className="animate-spin" />}
                            <span>Create teacher</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

