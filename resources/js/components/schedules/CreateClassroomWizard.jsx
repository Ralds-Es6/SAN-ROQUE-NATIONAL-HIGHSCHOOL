import React, { useState, useMemo, useEffect } from 'react';
import {
    ArrowLeft,
    Check,
    Plus,
    AlertCircle,
    Loader2,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../notifications/notify';
import WeeklyTimetableGrid from './WeeklyTimetableGrid';
import {
    DAYS_OF_WEEK,
    formatTime12h,
    timeToMinutes,
    isTeacherAuthorizedForGrade,
    isTeacherQualifiedForSubject,
    subjectAppliesToGrade,
    subjectMatchesCurriculum,
} from './DynamicKanbanTimetable';

const STRANDS_BY_TRACK = {
    Academic: [
        { code: 'Academic', name: 'Strengthened SHS Academic Pathway' },
        { code: 'STEM', name: 'STEM - Science, Technology, Engineering, & Math' },
        { code: 'HUMSS', name: 'HUMSS - Humanities & Social Sciences' },
        { code: 'ABM', name: 'ABM - Accountancy, Business, & Management' },
        { code: 'GAS', name: 'GAS - General Academic Strand' },
    ],
    TechPro: [
        { code: 'TechPro', name: 'Strengthened SHS Technical-Professional (TechPro)' },
    ],
    'Academic Track': [
        { code: 'STEM', name: 'STEM - Science, Technology, Engineering, & Math' },
        { code: 'HUMSS', name: 'HUMSS - Humanities & Social Sciences' },
        { code: 'ABM', name: 'ABM - Accountancy, Business, & Management' },
        { code: 'GAS', name: 'GAS - General Academic Strand' },
    ],
    'TVL Track': [
        { code: 'TVL-ICT', name: 'TVL-ICT - Information & Communications Tech' },
        { code: 'TVL-HE', name: 'TVL-HE - Home Economics' },
        { code: 'TVL-IA', name: 'TVL-IA - Industrial Arts' },
    ],
    'Junior High School': [
        { code: 'JHS General', name: 'Junior High General Curriculum' },
    ],
};

const STEPS = [
    { id: 1, title: 'Class details', desc: 'Grade, section, and room' },
    { id: 2, title: 'Weekly timetable', desc: 'Add periods (optional)' },
    { id: 3, title: 'Review', desc: 'Confirm class details' },
];

export default function CreateClassroomWizard({
    classes = [],
    teachers = [],
    subjects = [],
    existingSchedules = [],
    onCancel,
    onCreated,
}) {
    const [step, setStep] = useState(1);
    const [error, setError] = useState('');
    const [slotError, setSlotError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [activeSchoolYear, setActiveSchoolYear] = useState(null);

    const [form, setForm] = useState({
        name: '',
        section: '',
        grade_level: 7,
        curriculum_version: 'MATATAG',
        track: 'Junior High School',
        strand: 'JHS General',
        room: '',
        adviser_id: '',
        max_capacity: 45,
        shift: 'Whole Day Shift',
    });

    // Step 2: Draft timetable periods (optional)
    const [draftSchedules, setDraftSchedules] = useState([]);
    const [slotForm, setSlotForm] = useState({
        subject_id: '',
        teacher_id: '',
        selectedDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        start_time: '07:30',
        end_time: '08:30',
    });

    useEffect(() => {
        let mounted = true;
        if (typeof srnhsApi.getActiveSchoolYear === 'function') {
            srnhsApi
                .getActiveSchoolYear()
                .then((sy) => {
                    if (mounted && sy) setActiveSchoolYear(sy);
                })
                .catch(() => {});
        }
        return () => {
            mounted = false;
        };
    }, []);

    const resolveDefaultCurriculum = (gl) => {
        const g = Number(gl);
        if (activeSchoolYear) {
            if (g <= 10) return activeSchoolYear.jhs_curriculum || 'MATATAG';
            return activeSchoolYear.shs_curriculum || 'Strengthened SHS';
        }
        return g <= 10 ? 'MATATAG' : 'Strengthened SHS';
    };

    const gradeSubjects = useMemo(() => {
        const gl = Number(form.grade_level);
        return (subjects || []).filter((s) => {
            if (!subjectAppliesToGrade(s, gl)) return false;
            if (form.curriculum_version && !subjectMatchesCurriculum(s, form.curriculum_version)) return false;
            if (gl >= 11 && s.strand && form.strand && s.strand !== form.strand) return false;
            return true;
        });
    }, [subjects, form.grade_level, form.curriculum_version, form.strand]);

    const gradeTeachers = useMemo(() => {
        const gl = Number(form.grade_level);
        return (teachers || []).filter((t) => {
            if (!isTeacherAuthorizedForGrade(t, gl)) return false;
            if (slotForm.subject_id && !isTeacherQualifiedForSubject(t, slotForm.subject_id)) return false;
            return true;
        });
    }, [teachers, form.grade_level, slotForm.subject_id]);

    const eligibleAdvisers = useMemo(() => {
        const gl = Number(form.grade_level);
        return (teachers || []).filter(
            (t) => isTeacherAuthorizedForGrade(t, gl) && t.permissions?.is_adviser_eligible !== false
        );
    }, [teachers, form.grade_level]);

    const toggleSlotDay = (day) => {
        setSlotForm((prev) => {
            const exists = prev.selectedDays.includes(day);
            if (exists && prev.selectedDays.length === 1) return prev;
            return {
                ...prev,
                selectedDays: exists
                    ? prev.selectedDays.filter((d) => d !== day)
                    : [...prev.selectedDays, day],
            };
        });
    };

    const validateSlotForDay = (day, startTime, endTime, teacherId) => {
        const sMins = timeToMinutes(startTime);
        const eMins = timeToMinutes(endTime);
        if (!startTime || !endTime || eMins <= sMins) {
            return 'End time must be later than start time.';
        }

        const draftOverlap = draftSchedules.find((d) => {
            if (d.day_of_week !== day) return false;
            return timeToMinutes(d.start_time) < eMins && timeToMinutes(d.end_time) > sMins;
        });
        if (draftOverlap) {
            return `Overlaps with "${draftOverlap.subject?.name || 'Subject'}" on ${day} (${formatTime12h(draftOverlap.start_time)}–${formatTime12h(draftOverlap.end_time)}).`;
        }

        if (teacherId) {
            const tOverlap = (existingSchedules || []).find((s) => {
                if (Number(s.teacher_id) !== Number(teacherId) || s.day_of_week !== day) return false;
                return timeToMinutes(s.start_time) < eMins && timeToMinutes(s.end_time) > sMins;
            });
            if (tOverlap) {
                const tName = teachers.find((t) => Number(t.id) === Number(teacherId))?.name || 'Teacher';
                return `${tName} is already scheduled on ${day} (${formatTime12h(tOverlap.start_time)}–${formatTime12h(tOverlap.end_time)}).`;
            }
        }

        const roomTrim = (form.room || '').trim().toLowerCase();
        if (roomTrim && roomTrim !== 'room tba') {
            const rOverlap = (existingSchedules || []).find((s) => {
                if (s.day_of_week !== day) return false;
                if ((s.room || '').trim().toLowerCase() !== roomTrim) return false;
                return timeToMinutes(s.start_time) < eMins && timeToMinutes(s.end_time) > sMins;
            });
            if (rOverlap) {
                return `Room "${form.room}" is already occupied on ${day} (${formatTime12h(rOverlap.start_time)}–${formatTime12h(rOverlap.end_time)}).`;
            }
        }

        return null;
    };

    const handleAddDraftPeriod = (e) => {
        e.preventDefault();
        setSlotError('');

        if (!slotForm.subject_id) {
            setSlotError('Please select a subject.');
            return;
        }
        if (slotForm.selectedDays.length === 0) {
            setSlotError('Please select at least one day.');
            return;
        }

        const subjectObj = subjects.find((s) => Number(s.id) === Number(slotForm.subject_id));
        const teacherObj = slotForm.teacher_id
            ? teachers.find((t) => Number(t.id) === Number(slotForm.teacher_id))
            : null;

        for (const day of slotForm.selectedDays) {
            const err = validateSlotForDay(day, slotForm.start_time, slotForm.end_time, slotForm.teacher_id);
            if (err) {
                setSlotError(err);
                return;
            }
        }

        const newItems = slotForm.selectedDays.map((day) => ({
            id: `draft-${Date.now()}-${day}-${Math.random().toString(36).slice(2, 6)}`,
            day_of_week: day,
            subject_id: Number(slotForm.subject_id),
            subject: subjectObj || null,
            teacher_id: slotForm.teacher_id ? Number(slotForm.teacher_id) : null,
            teacher: teacherObj || null,
            start_time: slotForm.start_time,
            end_time: slotForm.end_time,
            room: form.room.trim() || 'Room TBA',
            session_type: 'lecture',
        }));

        setDraftSchedules((prev) => [...prev, ...newItems]);
        setSlotForm((prev) => ({
            ...prev,
            subject_id: '',
            teacher_id: '',
        }));
    };

    const handleDeleteDraftSlot = (slot) => {
        setDraftSchedules((prev) => prev.filter((item) => item.id !== slot.id));
    };

    const handleNext = () => {
        setError('');
        if (step === 1) {
            const name = form.name.trim();
            const section = form.section.trim();
            const room = form.room.trim();
            if (!name || !section || !room) {
                setError('Please enter class name, section name, and room location.');
                return;
            }
            const dup = classes.find((c) => c.name?.trim().toLowerCase() === name.toLowerCase());
            if (dup) {
                setError(`A class named "${dup.name}" already exists. Please use a unique class name.`);
                return;
            }
        }
        setStep((s) => Math.min(3, s + 1));
    };

    const handleCreate = async () => {
        setError('');
        setSubmitting(true);
        try {
            const payload = {
                name: form.name.trim(),
                section: form.section.trim(),
                grade_level: parseInt(form.grade_level, 10),
                curriculum_version: form.curriculum_version,
                school_year_id: activeSchoolYear?.id || null,
                track: form.track,
                strand: form.strand,
                room: form.room.trim(),
                adviser_id: form.adviser_id ? parseInt(form.adviser_id, 10) : null,
                max_capacity: parseInt(form.max_capacity, 10) || 45,
                shift: form.shift || 'Whole Day Shift',
                schedules: draftSchedules.map((d) => ({
                    subject_id: Number(d.subject_id),
                    teacher_id: d.teacher_id ? Number(d.teacher_id) : null,
                    day_of_week: d.day_of_week,
                    start_time: d.start_time,
                    end_time: d.end_time,
                    room: d.room || form.room.trim(),
                    session_type: d.session_type || 'lecture',
                })),
            };

            const res = await srnhsApi.createClass(payload);
            notify.success(
                'Class created',
                payload.schedules.length > 0
                    ? `${payload.name} and ${payload.schedules.length} schedule period(s) saved.`
                    : `${payload.name} is ready. You can add students or timetable periods anytime.`
            );
            if (onCreated) {
                await onCreated(res.data || res);
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Unable to create class.';
            setError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const selectedAdviser = teachers.find((t) => Number(t.id) === Number(form.adviser_id));

    return (
        <div className="space-y-5">
            {/* Breadcrumb + Back Link + Header (Exact Match to Add Teacher) */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <button
                        type="button"
                        onClick={onCancel}
                        className="hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer text-slate-400"
                    >
                        Classes &amp; sections
                    </button>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Add class</span>
                </div>

                <button
                    type="button"
                    onClick={onCancel}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 p-0 cursor-pointer mb-2"
                >
                    <ArrowLeft size={13} />
                    <span>Classes &amp; sections</span>
                </button>

                <div className="flex items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Add class
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 mb-0">
                            {form.name.trim() ? `${form.name.trim()} · Draft` : 'New class · Draft'}
                        </p>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                        Step {step} of 3
                    </span>
                </div>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* 2-Column Full-Page Wizard Layout (Exact Match to Add Teacher) */}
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
                        Changes are saved when you create the class.
                    </div>
                </div>

                {/* Right Step Content Card (9 cols) */}
                <div className="lg:col-span-9 bg-white border border-slate-200/90 rounded-xl p-6">
                    {/* STEP 1: Class Details */}
                    {step === 1 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Class details
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Enter the section name, grade level, room, and optional class adviser.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Class name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        placeholder="e.g. Grade 7 – Narra"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Section name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.section}
                                        onChange={(e) => setForm({ ...form, section: e.target.value })}
                                        placeholder="e.g. Narra"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Grade level *
                                    </label>
                                    <select
                                        value={form.grade_level}
                                        onChange={(e) => {
                                            const gl = parseInt(e.target.value, 10);
                                            const isShs = gl >= 11;
                                            const defaultCv = resolveDefaultCurriculum(gl);
                                            setForm({
                                                ...form,
                                                grade_level: gl,
                                                curriculum_version: defaultCv,
                                                track: isShs
                                                    ? defaultCv === 'Strengthened SHS'
                                                        ? 'Academic'
                                                        : 'Academic Track'
                                                    : 'Junior High School',
                                                strand: isShs
                                                    ? defaultCv === 'Strengthened SHS'
                                                        ? 'Academic'
                                                        : 'STEM'
                                                    : 'JHS General',
                                                adviser_id: '',
                                            });
                                            setDraftSchedules([]);
                                        }}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {[7, 8, 9, 10, 11, 12].map((g) => (
                                            <option key={g} value={g}>
                                                Grade {g} &middot; {g >= 11 ? 'Senior high school' : 'Junior high school'}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Curriculum version *
                                    </label>
                                    <select
                                        value={form.curriculum_version}
                                        onChange={(e) => {
                                            const cv = e.target.value;
                                            const isShs = Number(form.grade_level) >= 11;
                                            setForm({
                                                ...form,
                                                curriculum_version: cv,
                                                track: isShs
                                                    ? cv === 'Strengthened SHS'
                                                        ? 'Academic'
                                                        : 'Academic Track'
                                                    : 'Junior High School',
                                                strand: isShs
                                                    ? cv === 'Strengthened SHS'
                                                        ? 'Academic'
                                                        : 'STEM'
                                                    : 'JHS General',
                                            });
                                            setDraftSchedules([]);
                                        }}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {Number(form.grade_level) <= 10 ? (
                                            <>
                                                <option value="MATATAG">MATATAG (Revised K to 10)</option>
                                                <option value="Legacy JHS">Legacy K to 12 JHS</option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="Strengthened SHS">Strengthened SHS Curriculum</option>
                                                <option value="Legacy SHS">Legacy K to 12 SHS</option>
                                            </>
                                        )}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Classification / strand *
                                    </label>
                                    <select
                                        value={form.strand}
                                        onChange={(e) => setForm({ ...form, strand: e.target.value })}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        {(STRANDS_BY_TRACK[form.track] || STRANDS_BY_TRACK['Junior High School']).map((s) => (
                                            <option key={s.code} value={s.code}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Room / building location *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.room}
                                        onChange={(e) => setForm({ ...form, room: e.target.value })}
                                        placeholder="e.g. Room 204"
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Maximum capacity *
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={120}
                                        value={form.max_capacity}
                                        onChange={(e) => setForm({ ...form, max_capacity: e.target.value })}
                                        className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Class shift *
                                    </label>
                                    <select
                                        value={form.shift}
                                        onChange={(e) => setForm({ ...form, shift: e.target.value })}
                                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        <option value="Whole Day Shift">Whole day shift</option>
                                        <option value="Morning Shift">Morning shift</option>
                                        <option value="Afternoon Shift">Afternoon shift</option>
                                    </select>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100">
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Class adviser (optional)
                                </label>
                                <select
                                    value={form.adviser_id}
                                    onChange={(e) => setForm({ ...form, adviser_id: e.target.value })}
                                    className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                >
                                    <option value="">TBA — Assign later</option>
                                    {eligibleAdvisers.map((t) => {
                                        const busyClass = classes.find((c) => Number(c.adviser_id) === Number(t.id));
                                        return (
                                            <option key={t.id} value={t.id} disabled={Boolean(busyClass)}>
                                                {t.name} ({t.specialization || 'Faculty'})
                                                {busyClass
                                                    ? ` — Adviser of ${busyClass.name}`
                                                    : ' — Available · Subject teacher'}
                                            </option>
                                        );
                                    })}
                                </select>
                                <div className="text-[11px] text-slate-400 mt-1.5">
                                    Showing Grade {form.grade_level} adviser-eligible teachers. Subject teachers without an advisory section can be assigned here, or change a teacher&apos;s grade level under Teachers &rarr; Academic role.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: Weekly Timetable (Optional, Multi-Day Chips + Live Grid) */}
                    {step === 2 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Weekly timetable
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Optional — add initial class periods now or skip and schedule later inside Class workspace.
                                    </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium self-start sm:self-auto">
                                    {draftSchedules.length} period{draftSchedules.length === 1 ? '' : 's'} added
                                </span>
                            </div>

                            {/* Clean Inline Period Composer */}
                            <form
                                onSubmit={handleAddDraftPeriod}
                                className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-4"
                            >
                                {slotError && (
                                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                                        <AlertCircle size={14} className="shrink-0" />
                                        <span>{slotError}</span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Subject *
                                        </label>
                                        <select
                                            value={slotForm.subject_id}
                                            onChange={(e) =>
                                                setSlotForm({ ...slotForm, subject_id: e.target.value, teacher_id: '' })
                                            }
                                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        >
                                            <option value="">Select a subject</option>
                                            {gradeSubjects.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name} ({s.code})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Teacher
                                        </label>
                                        <select
                                            value={slotForm.teacher_id}
                                            onChange={(e) => setSlotForm({ ...slotForm, teacher_id: e.target.value })}
                                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        >
                                            <option value="">TBA — Assign later</option>
                                            {gradeTeachers.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.name} ({t.specialization || 'Faculty'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
                                    <div className="sm:col-span-6">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Days *
                                        </label>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {DAYS_OF_WEEK.map((day) => {
                                                const active = slotForm.selectedDays.includes(day);
                                                return (
                                                    <button
                                                        key={day}
                                                        type="button"
                                                        onClick={() => toggleSlotDay(day)}
                                                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                                                            active
                                                                ? 'bg-[#059669] text-white border-[#059669]'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                                        }`}
                                                    >
                                                        {day.slice(0, 3)}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="sm:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Start time *
                                        </label>
                                        <input
                                            type="time"
                                            value={slotForm.start_time}
                                            onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                                            className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <div className="sm:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            End time *
                                        </label>
                                        <input
                                            type="time"
                                            value={slotForm.end_time}
                                            onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                                            className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                                    >
                                        <Plus size={14} />
                                        <span>Add period to selected days</span>
                                    </button>
                                </div>
                            </form>

                            {/* Live Draft Weekly Timetable Grid */}
                            <WeeklyTimetableGrid
                                schedules={draftSchedules}
                                perspective="section"
                                compact={true}
                                hours={['07:00', '08:00', '09:00', '10:00', '11:00', '13:00']}
                                showIconInEmpty={false}
                                emptyTitle="No periods added yet"
                                emptyDescription="Add class periods above, or click Continue to review to create the class and schedule later."
                                editable={true}
                                onDeleteSlot={handleDeleteDraftSlot}
                            />
                        </div>
                    )}

                    {/* STEP 3: Review */}
                    {step === 3 && (
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-slate-100">
                                <h2 className="text-base font-bold text-slate-900 m-0">
                                    Review class details
                                </h2>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Check the draft before creating this class section.
                                </p>
                            </div>

                            <div className="pb-4 border-b border-slate-100">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold text-slate-900">Class details</span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            CLASS NAME
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.name}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            GRADE &amp; STRAND
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">
                                            Grade {form.grade_level} &middot; {form.strand}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            ROOM
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.room}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            CAPACITY
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">
                                            {form.max_capacity} seats
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            SHIFT
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">{form.shift}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            CLASS ADVISER
                                        </div>
                                        <div className="font-semibold text-slate-900 mt-0.5">
                                            {selectedAdviser?.name || 'TBA'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold text-slate-900">Weekly timetable</span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(2)}
                                        className="text-xs font-semibold text-[#059669] bg-transparent border-0 cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                </div>

                                {draftSchedules.length === 0 ? (
                                    <div className="text-xs text-slate-500">
                                        No periods scheduled yet — this class will start as <strong>Not scheduled</strong> and you can add periods inside Class workspace.
                                    </div>
                                ) : (
                                    <div className="text-xs text-slate-700 font-medium">
                                        {draftSchedules.length} period{draftSchedules.length === 1 ? '' : 's'} ready to save with this class.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Action Footer Bar (Exact Match to Add Teacher) */}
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

                    {step < 3 ? (
                        <button
                            type="button"
                            onClick={handleNext}
                            className="px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                        >
                            {step === 1 ? 'Continue to timetable' : 'Continue to review'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleCreate}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                        >
                            {submitting && <Loader2 size={14} className="animate-spin" />}
                            <span>{submitting ? 'Creating...' : 'Create class'}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
