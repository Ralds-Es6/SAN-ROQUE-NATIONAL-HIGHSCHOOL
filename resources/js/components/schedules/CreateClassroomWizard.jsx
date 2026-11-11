import React, { useState, useMemo, useEffect } from 'react';
import {
    School,
    CalendarCheck,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Plus,
    Trash2,
    Copy,
    Clock,
    MapPin,
    User,
    Layers,
    Users,
    BookOpen,
    AlertTriangle,
    Edit3,
    Sparkles,
    X,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../notifications/notify';
import NotificationBanner from '../notifications/NotificationBanner';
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
    'Academic': [
        { code: 'Academic', name: 'Strengthened SHS Academic Pathway' },
        { code: 'STEM', name: 'STEM - Science, Technology, Engineering, & Math' },
        { code: 'HUMSS', name: 'HUMSS - Humanities & Social Sciences' },
        { code: 'ABM', name: 'ABM - Accountancy, Business, & Management' },
        { code: 'GAS', name: 'GAS - General Academic Strand' },
    ],
    'TechPro': [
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

const QUICK_TIME_PRESETS = [
    { label: '7:30 – 8:30 AM', start: '07:30', end: '08:30' },
    { label: '8:30 – 9:30 AM', start: '08:30', end: '09:30' },
    { label: '9:45 – 10:45 AM', start: '09:45', end: '10:45' },
    { label: '10:45 – 11:45 AM', start: '10:45', end: '11:45' },
    { label: '1:00 – 2:00 PM', start: '13:00', end: '14:00' },
    { label: '2:00 – 3:00 PM', start: '14:00', end: '15:00' },
    { label: '3:00 – 4:00 PM', start: '15:00', end: '16:00' },
];

/**
 * CreateClassroomWizard
 * Strict 3-Step Multi-Step Creation Process:
 *   Step 1: Classroom Information (in-memory only)
 *   Step 2: Timetable Scheduling — multiple subjects/day + Duplicate Day feature (in-memory only)
 *   Step 3: Review & Create Classroom — atomic submission saving classroom + timetable together
 */
export default function CreateClassroomWizard({
    classes = [],
    teachers = [],
    subjects = [],
    existingSchedules = [],
    onCancel,
    onCreated,
}) {
    const [step, setStep] = useState(1); // 1 | 2 | 3
    const [stepError, setStepError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [activeSchoolYear, setActiveSchoolYear] = useState(null);

    useEffect(() => {
        srnhsApi.getSchoolYears()
            .then((res) => setActiveSchoolYear(res?.active || null))
            .catch(() => {});
    }, []);

    const resolveDefaultCurriculum = (gl) => {
        const gradeNum = Number(gl);
        if (gradeNum <= 10) {
            const matGrades = activeSchoolYear?.jhs_matatag_grades || [7, 8, 9, 10];
            return matGrades.map(Number).includes(gradeNum) ? 'MATATAG' : 'Legacy JHS';
        }
        if (gradeNum === 11) return 'Strengthened SHS';
        return activeSchoolYear?.shs_grade12_is_pilot ? 'Strengthened SHS' : 'Legacy SHS';
    };

    // Step 1: Classroom Information State (preserved across all steps, never saved prematurely)
    const [classroomForm, setClassroomForm] = useState({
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

    // Step 2: Draft Timetable Schedules State (in-memory only until Step 3 final submit)
    const [draftSchedules, setDraftSchedules] = useState([]);
    const [activeDay, setActiveDay] = useState('Monday');
    const [slotForm, setSlotForm] = useState({
        subject_id: '',
        teacher_id: '',
        start_time: '07:30',
        end_time: '08:30',
        room: '',
        session_type: 'lecture',
    });
    const [slotError, setSlotError] = useState(null);

    // Duplicate Day Controls State
    const [duplicateSourceDay, setDuplicateSourceDay] = useState('Monday');
    const [duplicateTargetDays, setDuplicateTargetDays] = useState(['Friday']);

    // Filter subjects strictly matching Step 1 grade level, curriculum version, and SHS track/strand
    const gradeSubjects = useMemo(() => {
        const gl = Number(classroomForm.grade_level);
        const cv = classroomForm.curriculum_version;
        const targetStrand = classroomForm.strand;
        return subjects.filter((s) => {
            if (!subjectAppliesToGrade(s, gl)) return false;
            if (cv && !subjectMatchesCurriculum(s, cv)) return false;
            if (gl >= 11 && s.strand && targetStrand && s.strand !== targetStrand) return false;
            return true;
        });
    }, [subjects, classroomForm.grade_level, classroomForm.curriculum_version, classroomForm.strand]);

    // Filter teachers authorized for Step 1 grade level AND qualified in teacher_subjects for selected subject
    const gradeTeachers = useMemo(() => {
        const gl = Number(classroomForm.grade_level);
        const subjId = Number(slotForm.subject_id || 0);
        return teachers.filter((t) => {
            if (!isTeacherAuthorizedForGrade(t, gl)) return false;
            if (subjId && !isTeacherQualifiedForSubject(t, subjId)) return false;
            return true;
        });
    }, [teachers, classroomForm.grade_level, slotForm.subject_id]);

    // Helper: check if teacher has overlap or reached daily cap on a given day (across DB + draft)
    const getTeacherDayCheck = (teacherId, day, startTime, endTime) => {
        const tId = Number(teacherId);
        const startMins = timeToMinutes(startTime);
        const endMins = timeToMinutes(endTime);
        const teacherObj = teachers.find((t) => Number(t.id) === tId);
        const cap = Number(teacherObj?.max_classes_per_day || 9);

        const combinedTeacherSlots = [
            ...existingSchedules.filter((s) => Number(s.teacher_id) === tId && s.day_of_week === day),
            ...draftSchedules.filter((s) => Number(s.teacher_id) === tId && s.day_of_week === day),
        ];

        const conflict = combinedTeacherSlots.find((s) => {
            const sStart = timeToMinutes(s.start_time);
            const sEnd = timeToMinutes(s.end_time);
            return sStart < endMins && sEnd > startMins;
        });

        return {
            dailyCount: combinedTeacherSlots.length,
            cap,
            isDailyCapReached: combinedTeacherSlots.length >= cap,
            conflict,
        };
    };

    // Helper: check conflicts for a proposed slot on a specific day
    const validateProposedSlot = (day, slot, currentDrafts = draftSchedules) => {
        const startMins = timeToMinutes(slot.start_time);
        const endMins = timeToMinutes(slot.end_time);

        if (!slot.subject_id) return 'Please select a subject from the Subjects Masterlist.';
        if (!slot.start_time || !slot.end_time || endMins <= startMins) {
            return 'End time must be later than start time.';
        }

        // 1. Classroom self-overlap within draft schedules for that day
        const classOverlap = currentDrafts.find((d) => {
            if (d.day_of_week !== day) return false;
            const dStart = timeToMinutes(d.start_time);
            const dEnd = timeToMinutes(d.end_time);
            return dStart < endMins && dEnd > startMins;
        });
        if (classOverlap) {
            const subj = subjects.find((s) => Number(s.id) === Number(classOverlap.subject_id));
            return `Classroom time overlap on ${day}: ${subj?.name || 'Another subject'} is already set at ${formatTime12h(classOverlap.start_time)} – ${formatTime12h(classOverlap.end_time)}.`;
        }

        // 2. Teacher overlap & daily cap (when assigned; TBA entries skip teacher check)
        if (slot.teacher_id) {
            const tId = Number(slot.teacher_id);
            const teacherObj = teachers.find((t) => Number(t.id) === tId);
            const cap = Number(teacherObj?.max_classes_per_day || 9);
            const teacherDaySlots = [
                ...existingSchedules.filter((s) => Number(s.teacher_id) === tId && s.day_of_week === day),
                ...currentDrafts.filter((d) => Number(d.teacher_id) === tId && d.day_of_week === day),
            ];

            if (teacherDaySlots.length >= cap) {
                return `${teacherObj?.name || 'Teacher'} has reached the maximum ${cap} classes on ${day}.`;
            }

            const teacherOverlap = teacherDaySlots.find((s) => {
                const sStart = timeToMinutes(s.start_time);
                const sEnd = timeToMinutes(s.end_time);
                return sStart < endMins && sEnd > startMins;
            });
            if (teacherOverlap) {
                return `${teacherObj?.name || 'Teacher'} already has a class on ${day} from ${formatTime12h(teacherOverlap.start_time)} to ${formatTime12h(teacherOverlap.end_time)}.`;
            }
        }

        // 3. Physical Room occupancy overlap (existing DB)
        const effectiveRoom = (slot.room || classroomForm.room || '').trim();
        if (effectiveRoom && effectiveRoom.toLowerCase() !== 'room tba') {
            const roomOverlap = existingSchedules.find((s) => {
                if (s.day_of_week !== day) return false;
                if ((s.room || '').trim().toLowerCase() !== effectiveRoom.toLowerCase()) return false;
                const sStart = timeToMinutes(s.start_time);
                const sEnd = timeToMinutes(s.end_time);
                return sStart < endMins && sEnd > startMins;
            });
            if (roomOverlap) {
                return `Room "${effectiveRoom}" is already occupied on ${day} from ${formatTime12h(roomOverlap.start_time)} to ${formatTime12h(roomOverlap.end_time)}.`;
            }
        }

        return null;
    };

    // ── Step 1 -> Step 2 Navigation (Validation Only, NO DB Save) ──
    const handleStep1Next = (e) => {
        e.preventDefault();
        setStepError(null);

        const name = classroomForm.name.trim();
        const section = classroomForm.section.trim();
        const room = classroomForm.room.trim();

        if (!name || !section || !room) {
            const msg = 'Please complete Classroom Display Name, Section Identifier, and Physical Room / Building before proceeding.';
            setStepError(msg);
            notify.warning('Required Classroom Information Missing', msg);
            return;
        }

        const duplicateClass = classes.find(
            (c) => c.name?.trim().toLowerCase() === name.toLowerCase()
        );
        if (duplicateClass) {
            const msg = `A classroom named "${duplicateClass.name}" already exists. Please use a unique Classroom Display Name.`;
            setStepError(msg);
            notify.warning('Duplicate Classroom Name', msg);
            return;
        }

        // Set default room on Step 2 slot form if empty
        if (!slotForm.room) {
            setSlotForm((prev) => ({ ...prev, room }));
        }

        setStep(2);
    };

    // ── Step 2: Add Schedule Entry to Selected Day (In-Memory Only) ──
    const handleAddDraftSlot = async (e) => {
        e.preventDefault();
        setSlotError(null);

        const candidate = {
            localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            day_of_week: activeDay,
            subject_id: Number(slotForm.subject_id),
            teacher_id: slotForm.teacher_id ? Number(slotForm.teacher_id) : null,
            start_time: slotForm.start_time,
            end_time: slotForm.end_time,
            room: (slotForm.room || classroomForm.room || 'Room TBA').trim(),
            session_type: slotForm.session_type || 'lecture',
        };

        const err = validateProposedSlot(activeDay, candidate);
        if (err) {
            setSlotError(err);
            notify.warning('Schedule Validation', err);
            return;
        }

        // Also run read-only backend conflict pre-check (does not save anything!)
        try {
            const check = await srnhsApi.checkScheduleConflict({
                teacher_id: candidate.teacher_id,
                day_of_week: candidate.day_of_week,
                start_time: candidate.start_time,
                end_time: candidate.end_time,
                room: candidate.room,
            });
            if (check?.has_conflict && check.conflicts?.length > 0) {
                const msg = check.conflicts[0].message;
                setSlotError(msg);
                notify.conflict('Schedule Conflict Detected', msg);
                return;
            }
        } catch {
            // Client validation already executed above
        }

        setDraftSchedules((prev) => [...prev, candidate]);
        setSlotForm((prev) => ({
            ...prev,
            subject_id: '',
            teacher_id: '',
        }));
        notify.success('Period Added to Draft', `Added subject schedule to ${activeDay} (not saved yet).`);
    };

    // ── Step 2: Duplicate Day Schedule to Selected Target Day(s) ──
    const handleDuplicateDay = () => {
        setSlotError(null);
        const sourceEntries = draftSchedules.filter((d) => d.day_of_week === duplicateSourceDay);

        if (sourceEntries.length === 0) {
            const msg = `${duplicateSourceDay} has no schedule entries to duplicate.`;
            setSlotError(msg);
            notify.warning('No Source Schedules', msg);
            return;
        }

        const targets = duplicateTargetDays.filter((d) => d !== duplicateSourceDay);
        if (targets.length === 0) {
            const msg = 'Select at least one destination day different from the source day.';
            setSlotError(msg);
            notify.warning('Select Destination Day', msg);
            return;
        }

        let workingDrafts = [...draftSchedules];
        let addedCount = 0;
        const skippedReasons = [];

        for (const targetDay of targets) {
            for (const src of sourceEntries) {
                const cloned = {
                    ...src,
                    localId: `draft-${Date.now()}-${targetDay}-${Math.random().toString(36).slice(2, 7)}`,
                    day_of_week: targetDay,
                };
                const err = validateProposedSlot(targetDay, cloned, workingDrafts);
                if (err) {
                    skippedReasons.push(`${targetDay} (${formatTime12h(src.start_time)}): ${err}`);
                } else {
                    workingDrafts.push(cloned);
                    addedCount++;
                }
            }
        }

        setDraftSchedules(workingDrafts);

        if (addedCount > 0) {
            setActiveDay(targets[0]);
            notify.success(
                'Schedule Duplicated',
                `Copied ${addedCount} period(s) from ${duplicateSourceDay} to ${targets.join(', ')}.`
            );
        }

        if (skippedReasons.length > 0) {
            setSlotError(skippedReasons[0]);
            notify.warning('Some Slots Skipped Due to Conflicts', skippedReasons[0]);
        }
    };

    const handleRemoveDraftSlot = (localId) => {
        setDraftSchedules((prev) => prev.filter((d) => d.localId !== localId));
    };

    // ── Step 2 -> Step 3 Navigation (Validation Only, NO DB Save) ──
    const handleStep2Next = () => {
        setStepError(null);
        if (draftSchedules.length === 0) {
            const msg = 'Add at least one subject schedule entry to the timetable before proceeding to review.';
            setStepError(msg);
            notify.warning('Timetable Required', msg);
            return;
        }
        setStep(3);
    };

    // ── Step 3: Final Atomic Submission (Saves Classroom + Timetable Together) ──
    const handleFinalCreateClassroom = async () => {
        setStepError(null);
        setSubmitting(true);
        try {
            const payload = {
                name: classroomForm.name.trim(),
                section: classroomForm.section.trim(),
                grade_level: parseInt(classroomForm.grade_level, 10),
                curriculum_version: classroomForm.curriculum_version,
                school_year_id: activeSchoolYear?.id || null,
                track: classroomForm.track,
                strand: classroomForm.strand,
                room: classroomForm.room.trim(),
                adviser_id: classroomForm.adviser_id ? parseInt(classroomForm.adviser_id, 10) : null,
                max_capacity: parseInt(classroomForm.max_capacity, 10) || 45,
                shift: classroomForm.shift || 'Whole Day Shift',
                schedules: draftSchedules.map((d) => ({
                    subject_id: Number(d.subject_id),
                    teacher_id: d.teacher_id ? Number(d.teacher_id) : null,
                    day_of_week: d.day_of_week,
                    start_time: d.start_time,
                    end_time: d.end_time,
                    room: d.room || classroomForm.room.trim(),
                    session_type: d.session_type || 'lecture',
                })),
            };

            const res = await srnhsApi.createClass(payload);
            notify.createSuccess(
                'Classroom & Timetable Created',
                `${payload.name} and its ${payload.schedules.length} schedule period(s) were saved together.`
            );
            if (onCreated) {
                await onCreated(res.data || res);
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Unable to create classroom and timetable.';
            setStepError(msg);
            notify.error('Creation Failed (Nothing Saved)', msg);
        } finally {
            setSubmitting(false);
        }
    };

    const activeDayEntries = useMemo(() => {
        return draftSchedules
            .filter((d) => d.day_of_week === activeDay)
            .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
    }, [draftSchedules, activeDay]);

    const selectedAdviserObj = teachers.find((t) => Number(t.id) === Number(classroomForm.adviser_id));

    return (
        <div>
            {/* ── Compact 3-Step Indicator Bar ── */}
            <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                    {[
                        { num: 1, label: '1. Classroom Info' },
                        { num: 2, label: '2. Timetable' },
                        { num: 3, label: '3. Review & Create' },
                    ].map((s) => {
                        const isActive = step === s.num;
                        const isDone = step > s.num;
                        return (
                            <div
                                key={s.num}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                    isActive
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : isDone
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                            : 'bg-white text-slate-500 border-slate-200'
                                }`}
                            >
                                {isDone && <CheckCircle2 size={13} className="text-emerald-600" />}
                                <span>{s.label}</span>
                            </div>
                        );
                    })}
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                    No data saved until Step 3 confirmation
                </span>
            </div>

            {/* ── Step Error Banner ── */}
            {stepError && (
                <div className="px-6 pt-5">
                    <NotificationBanner
                        variant="danger"
                        badge="VALIDATION"
                        title="Action Required"
                        message={stepError}
                        onDismiss={() => setStepError(null)}
                        compact
                    />
                </div>
            )}

            {/* =================================================================
                STEP 1: CLASSROOM INFORMATION (NO SAVE)
               ================================================================= */}
            {step === 1 && (
                <form onSubmit={handleStep1Next} className="p-6 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Classroom Display Name *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Grade 7 - Narra"
                                value={classroomForm.name}
                                onChange={(e) => setClassroomForm({ ...classroomForm, name: e.target.value })}
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Section Identifier *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Narra"
                                value={classroomForm.section}
                                onChange={(e) => setClassroomForm({ ...classroomForm, section: e.target.value })}
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Grade Level *
                            </label>
                            <select
                                value={classroomForm.grade_level}
                                onChange={(e) => {
                                    const gl = parseInt(e.target.value, 10);
                                    const isShs = gl >= 11;
                                    const defaultCv = resolveDefaultCurriculum(gl);
                                    setClassroomForm({
                                        ...classroomForm,
                                        grade_level: gl,
                                        curriculum_version: defaultCv,
                                        track: isShs ? (defaultCv === 'Strengthened SHS' ? 'Academic' : 'Academic Track') : 'Junior High School',
                                        strand: isShs ? (defaultCv === 'Strengthened SHS' ? 'Academic' : 'STEM') : 'JHS General',
                                        adviser_id: '',
                                    });
                                    setDraftSchedules([]);
                                    setSlotForm((prev) => ({ ...prev, subject_id: '', teacher_id: '' }));
                                }}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            >
                                {[7, 8, 9, 10, 11, 12].map((g) => (
                                    <option key={g} value={g}>
                                        Grade {g} ({g >= 11 ? 'Senior High School' : 'Junior High School'})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Curriculum Version *
                            </label>
                            <select
                                value={classroomForm.curriculum_version}
                                onChange={(e) => {
                                    const cv = e.target.value;
                                    const isShs = Number(classroomForm.grade_level) >= 11;
                                    setClassroomForm({
                                        ...classroomForm,
                                        curriculum_version: cv,
                                        track: isShs ? (cv === 'Strengthened SHS' ? 'Academic' : 'Academic Track') : 'Junior High School',
                                        strand: isShs ? (cv === 'Strengthened SHS' ? 'Academic' : 'STEM') : 'JHS General',
                                    });
                                    setDraftSchedules([]);
                                    setSlotForm((prev) => ({ ...prev, subject_id: '', teacher_id: '' }));
                                }}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            >
                                {Number(classroomForm.grade_level) <= 10 ? (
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
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Track / Classification *
                            </label>
                            <select
                                value={classroomForm.strand}
                                onChange={(e) => setClassroomForm({ ...classroomForm, strand: e.target.value })}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            >
                                {(STRANDS_BY_TRACK[classroomForm.track] || STRANDS_BY_TRACK['Junior High School']).map((s) => (
                                    <option key={s.code} value={s.code}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Physical Room / Building *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Building B - Room 204"
                                value={classroomForm.room}
                                onChange={(e) => setClassroomForm({ ...classroomForm, room: e.target.value })}
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Class Adviser ({Number(classroomForm.grade_level) >= 11 ? 'SHS' : 'JHS'} / TBA)
                            </label>
                            <select
                                value={classroomForm.adviser_id}
                                onChange={(e) => setClassroomForm({ ...classroomForm, adviser_id: e.target.value })}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            >
                                <option value="">TBA — To Be Assigned</option>
                                {teachers
                                    .filter(
                                        (t) =>
                                            isTeacherAuthorizedForGrade(t, classroomForm.grade_level) &&
                                            t.permissions?.is_adviser_eligible !== false
                                    )
                                    .map((t) => {
                                        const advisingClass = classes.find(
                                            (c) => Number(c.adviser_id) === Number(t.id)
                                        );
                                        const isBusy = Boolean(advisingClass);
                                        return (
                                            <option key={t.id} value={t.id} disabled={isBusy}>
                                                {t.name} ({t.specialization || 'Faculty'})
                                                {isBusy ? ` — [OCCUPIED] Adviser of ${advisingClass.name}` : ''}
                                            </option>
                                        );
                                    })}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Maximum Seat Capacity
                            </label>
                            <input
                                type="number"
                                min={10}
                                max={100}
                                value={classroomForm.max_capacity}
                                onChange={(e) => setClassroomForm({ ...classroomForm, max_capacity: e.target.value })}
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Class Shift
                            </label>
                            <select
                                value={classroomForm.shift}
                                onChange={(e) => setClassroomForm({ ...classroomForm, shift: e.target.value })}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            >
                                <option value="Whole Day Shift">Whole Day Shift</option>
                                <option value="Morning Shift">Morning Shift</option>
                                <option value="Afternoon Shift">Afternoon Shift</option>
                            </select>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            <span>Next: Timetable Scheduling</span>
                            <ChevronRight size={15} />
                        </button>
                    </div>
                </form>
            )}

            {/* =================================================================
                STEP 2: TIMETABLE SCHEDULING (MULTIPLE/DAY + DUPLICATE, NO SAVE)
               ================================================================= */}
            {step === 2 && (
                <div className="p-6 sm:p-8 space-y-6">
                    {/* Context Strip */}
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3">
                        <div className="flex items-center gap-3 flex-wrap">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-extrabold">
                                {classroomForm.name}
                            </span>
                            <span className="text-xs font-bold text-emerald-950">
                                Grade {classroomForm.grade_level} &bull; {classroomForm.strand}
                            </span>
                            <span className="text-xs font-semibold text-emerald-800">
                                Room: {classroomForm.room}
                            </span>
                        </div>
                        <span className="text-xs font-extrabold text-emerald-800">
                            {draftSchedules.length} period{draftSchedules.length === 1 ? '' : 's'} configured in draft
                        </span>
                    </div>

                    {/* Day Selector Tabs */}
                    <div className="flex items-center gap-2 flex-wrap">
                        {DAYS_OF_WEEK.map((day) => {
                            const count = draftSchedules.filter((d) => d.day_of_week === day).length;
                            const isSelected = activeDay === day;
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => {
                                        setActiveDay(day);
                                        setSlotError(null);
                                    }}
                                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                                        isSelected
                                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                                            : 'bg-white text-emerald-950 border-emerald-200 hover:bg-emerald-50'
                                    }`}
                                >
                                    <span>{day}</span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                            isSelected
                                                ? 'bg-white/20 text-white'
                                                : count > 0
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-slate-100 text-slate-500'
                                        }`}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Split Workspace: Add Period Form (Left) + Day Schedule List & Duplicate Day Tool (Right) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Left: Add Subject Schedule to Active Day */}
                        <form
                            onSubmit={handleAddDraftSlot}
                            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900 m-0 flex items-center gap-2">
                                    <Plus size={16} className="text-emerald-600" />
                                    <span>Add Subject to {activeDay}</span>
                                </h3>
                                <span className="text-[11px] font-bold text-emerald-700">Multiple allowed</span>
                            </div>

                            {slotError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                                    <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                                    <span>{slotError}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Subject (Grade {classroomForm.grade_level} &bull; {classroomForm.curriculum_version}) *
                                </label>
                                <select
                                    required
                                    value={slotForm.subject_id}
                                    onChange={(e) =>
                                        setSlotForm({ ...slotForm, subject_id: e.target.value, teacher_id: '' })
                                    }
                                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                >
                                    <option value="">
                                        {gradeSubjects.length === 0
                                            ? 'No active school-offered subjects for this grade & curriculum...'
                                            : 'Select Offered Subject...'}
                                    </option>
                                    {gradeSubjects.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.code} — {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Qualified Teacher (or TBA)
                                </label>
                                <select
                                    value={slotForm.teacher_id}
                                    onChange={(e) => setSlotForm({ ...slotForm, teacher_id: e.target.value })}
                                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                >
                                    <option value="">
                                        {gradeTeachers.length === 0
                                            ? 'TBA — To Be Assigned (No qualified teacher available)'
                                            : 'TBA — To Be Assigned (or select qualified teacher)'}
                                    </option>
                                    {gradeTeachers.map((t) => {
                                        const check = getTeacherDayCheck(
                                            t.id,
                                            activeDay,
                                            slotForm.start_time,
                                            slotForm.end_time
                                        );
                                        const disabled = Boolean(check.conflict) || check.isDailyCapReached;
                                        const tag = check.conflict
                                            ? `[OCCUPIED ${formatTime12h(check.conflict.start_time)}]`
                                            : check.isDailyCapReached
                                                ? `[CAP ${check.dailyCount}/${check.cap}]`
                                                : `[VACANT]`;
                                        return (
                                            <option key={t.id} value={t.id} disabled={disabled}>
                                                {t.name} {tag}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Start Time *
                                    </label>
                                    <input
                                        type="time"
                                        required
                                        value={slotForm.start_time}
                                        onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        End Time *
                                    </label>
                                    <input
                                        type="time"
                                        required
                                        value={slotForm.end_time}
                                        onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                    />
                                </div>
                            </div>

                            {/* Quick Time Presets */}
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                                    Quick Time Presets
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_TIME_PRESETS.map((p) => {
                                        const isPresetActive =
                                            slotForm.start_time === p.start && slotForm.end_time === p.end;
                                        return (
                                            <button
                                                key={p.label}
                                                type="button"
                                                onClick={() =>
                                                    setSlotForm({ ...slotForm, start_time: p.start, end_time: p.end })
                                                }
                                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                                                    isPresetActive
                                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {p.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Room / Venue
                                    </label>
                                    <input
                                        type="text"
                                        value={slotForm.room}
                                        placeholder={classroomForm.room || 'Room TBA'}
                                        onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Session Type
                                    </label>
                                    <select
                                        value={slotForm.session_type}
                                        onChange={(e) => setSlotForm({ ...slotForm, session_type: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                                    >
                                        <option value="lecture">Lecture / Class</option>
                                        <option value="laboratory">Laboratory</option>
                                        <option value="remedial">Remedial</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer shadow-xs transition-all"
                            >
                                <Plus size={15} />
                                <span>Add Schedule to {activeDay}</span>
                            </button>
                        </form>

                        {/* Right: Day Schedule List + Duplicate Day Tool */}
                        <div className="lg:col-span-7 space-y-5">
                            {/* Duplicate Day Tool */}
                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
                                <div className="flex items-center gap-2 text-xs font-black text-emerald-950 uppercase tracking-wider mb-3">
                                    <Copy size={14} className="text-emerald-700" />
                                    <span>Duplicate Day Schedule to Other Days</span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-emerald-900">Copy from:</span>
                                        <select
                                            value={duplicateSourceDay}
                                            onChange={(e) => setDuplicateSourceDay(e.target.value)}
                                            className="px-3 py-1.5 text-xs font-bold bg-white border border-emerald-200 rounded-xl outline-none focus:border-emerald-600"
                                        >
                                            {DAYS_OF_WEEK.map((d) => (
                                                <option key={d} value={d}>
                                                    {d} ({draftSchedules.filter((s) => s.day_of_week === d).length})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="flex items-center gap-1.5 flex-wrap flex-1">
                                        <span className="text-xs font-bold text-emerald-900">To:</span>
                                        {DAYS_OF_WEEK.filter((d) => d !== duplicateSourceDay).map((target) => {
                                            const checked = duplicateTargetDays.includes(target);
                                            return (
                                                <button
                                                    key={target}
                                                    type="button"
                                                    onClick={() =>
                                                        setDuplicateTargetDays((prev) =>
                                                            prev.includes(target)
                                                                ? prev.filter((x) => x !== target)
                                                                : [...prev, target]
                                                        )
                                                    }
                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                                                        checked
                                                            ? 'bg-emerald-700 text-white border-emerald-700'
                                                            : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                                                    }`}
                                                >
                                                    {target.slice(0, 3)}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleDuplicateDay}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#00563F] hover:bg-emerald-900 text-white border-0 cursor-pointer shadow-xs transition-colors"
                                    >
                                        <Copy size={13} />
                                        <span>Duplicate</span>
                                    </button>
                                </div>
                            </div>

                            {/* Scheduled Subjects List for Active Day */}
                            <div className="bg-white border border-emerald-200 rounded-2xl overflow-hidden">
                                <div className="px-5 py-3.5 bg-emerald-100/70 border-b border-emerald-200 flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-xs font-black text-emerald-950 uppercase tracking-wider">
                                        <CalendarCheck size={15} className="text-emerald-700" />
                                        <span>{activeDay} Schedule Entries ({activeDayEntries.length})</span>
                                    </div>
                                    {activeDayEntries.length > 0 && duplicateSourceDay !== activeDay && (
                                        <button
                                            type="button"
                                            onClick={() => setDuplicateSourceDay(activeDay)}
                                            className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-transparent border-0 cursor-pointer"
                                        >
                                            Use {activeDay} as copy source
                                        </button>
                                    )}
                                </div>

                                {activeDayEntries.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <BookOpen size={28} className="mx-auto text-emerald-300 mb-2" />
                                        <p className="text-xs font-bold text-emerald-950 m-0">
                                            No subjects scheduled for {activeDay} yet.
                                        </p>
                                        <p className="text-[11px] text-emerald-700/80 mt-1 mb-0">
                                            Add one or more subjects using the form on the left, or duplicate another day&apos;s timetable.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-emerald-100">
                                        {activeDayEntries.map((entry) => {
                                            const subj = subjects.find((s) => Number(s.id) === Number(entry.subject_id));
                                            const tchr = teachers.find((t) => Number(t.id) === Number(entry.teacher_id));
                                            return (
                                                <div
                                                    key={entry.localId}
                                                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-emerald-50/40 transition-colors"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-emerald-100 text-emerald-900">
                                                                {formatTime12h(entry.start_time)} – {formatTime12h(entry.end_time)}
                                                            </span>
                                                            <span className="text-sm font-extrabold text-slate-900">
                                                                {subj?.name || 'Subject'}
                                                            </span>
                                                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                                                {entry.session_type}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs text-slate-600 font-medium mt-1 flex items-center gap-3 flex-wrap">
                                                            <span className="inline-flex items-center gap-1">
                                                                <User size={12} className="text-emerald-600" />
                                                                {tchr?.name || 'TBA (To Be Assigned)'}
                                                            </span>
                                                            <span className="inline-flex items-center gap-1">
                                                                <MapPin size={12} className="text-emerald-600" />
                                                                {entry.room}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveDraftSlot(entry.localId)}
                                                        title="Remove period"
                                                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 bg-transparent cursor-pointer transition-colors"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Step 2 Navigation */}
                    <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                        <button
                            type="button"
                            onClick={() => {
                                setStepError(null);
                                setStep(1);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 border-0 cursor-pointer transition-colors"
                        >
                            <ChevronLeft size={15} />
                            <span>Back: Classroom Information</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleStep2Next}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer shadow-xs transition-all"
                        >
                            <span>Next: Review &amp; Create</span>
                            <ChevronRight size={15} />
                        </button>
                    </div>
                </div>
            )}

            {/* =================================================================
                STEP 3: REVIEW AND FINAL ATOMIC CREATION
               ================================================================= */}
            {step === 3 && (
                <div className="p-6 sm:p-8 space-y-6">
                    <NotificationBanner
                        variant="info"
                        badge="FINAL REVIEW"
                        title="Confirm Classroom & Timetable Details"
                        message="Review all classroom details and scheduled subjects below. Clicking Create Classroom will save everything together as one complete operation."
                        compact
                    />

                    {/* Review Section 1: Classroom Information */}
                    <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-200/70">
                            <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
                                <School size={17} className="text-emerald-700" />
                                <span>Classroom Information</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 px-3 py-1.5 rounded-lg cursor-pointer"
                            >
                                <Edit3 size={13} />
                                <span>Edit Info</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Display Name</span>
                                <span className="font-black text-slate-900 text-sm">{classroomForm.name}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Section</span>
                                <span className="font-bold text-slate-800">{classroomForm.section}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Grade &amp; Strand</span>
                                <span className="font-bold text-slate-800">
                                    Grade {classroomForm.grade_level} &bull; {classroomForm.curriculum_version} &bull; {classroomForm.strand}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Room / Venue</span>
                                <span className="font-bold text-slate-800">{classroomForm.room}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Class Adviser</span>
                                <span className="font-bold text-slate-800">
                                    {selectedAdviserObj?.name || 'TBA (To Be Assigned)'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Seat Capacity</span>
                                <span className="font-bold text-slate-800">{classroomForm.max_capacity} students</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Shift</span>
                                <span className="font-bold text-slate-800">{classroomForm.shift}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Total Periods</span>
                                <span className="font-black text-emerald-700">{draftSchedules.length} weekly session(s)</span>
                            </div>
                        </div>
                    </div>

                    {/* Review Section 2: Configured Timetable by Day */}
                    <div className="bg-white border border-emerald-200 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100">
                            <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
                                <CalendarCheck size={17} className="text-emerald-700" />
                                <span>Configured Timetable ({draftSchedules.length} Scheduled Entries)</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg cursor-pointer"
                            >
                                <Edit3 size={13} />
                                <span>Edit Timetable</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {DAYS_OF_WEEK.map((day) => {
                                const dayList = draftSchedules
                                    .filter((d) => d.day_of_week === day)
                                    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
                                return (
                                    <div key={day} className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5">
                                        <div className="flex items-center justify-between mb-2.5 pb-1.5 border-b border-emerald-200/60">
                                            <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                                                {day}
                                            </span>
                                            <span className="text-[11px] font-bold text-emerald-700">
                                                {dayList.length} period{dayList.length === 1 ? '' : 's'}
                                            </span>
                                        </div>

                                        {dayList.length === 0 ? (
                                            <div className="text-[11px] text-slate-400 italic py-2">
                                                No periods scheduled
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {dayList.map((entry) => {
                                                    const subj = subjects.find((s) => Number(s.id) === Number(entry.subject_id));
                                                    const tchr = teachers.find((t) => Number(t.id) === Number(entry.teacher_id));
                                                    return (
                                                        <div
                                                            key={entry.localId}
                                                            className="bg-white rounded-lg border border-emerald-100 p-2.5 text-xs"
                                                        >
                                                            <div className="font-extrabold text-emerald-800 text-[11px]">
                                                                {formatTime12h(entry.start_time)} – {formatTime12h(entry.end_time)}
                                                            </div>
                                                            <div className="font-bold text-slate-900 mt-0.5">
                                                                {subj?.name || 'Subject'}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                                {tchr?.name || 'Teacher'} &bull; {entry.room}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Step 3 Final Submission Controls */}
                    <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                                setStepError(null);
                                setStep(2);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 border-0 cursor-pointer transition-colors disabled:opacity-50"
                        >
                            <ChevronLeft size={15} />
                            <span>Back: Timetable Scheduling</span>
                        </button>

                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleFinalCreateClassroom}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer transition-colors disabled:opacity-50"
                        >
                            <Sparkles size={15} />
                            <span>{submitting ? 'Creating Classroom & Timetable...' : 'Create Classroom'}</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

