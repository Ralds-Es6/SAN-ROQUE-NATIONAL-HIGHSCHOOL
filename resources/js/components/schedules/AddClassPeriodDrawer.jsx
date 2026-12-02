import React, { useState, useMemo, useEffect } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import SlideOverDrawer from '../modals/SlideOverDrawer';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../notifications/notify';
import {
    DAYS_OF_WEEK,
    subjectAppliesToGrade,
    subjectMatchesCurriculum,
    isTeacherAuthorizedForGrade,
    isTeacherQualifiedForSubject,
} from './DynamicKanbanTimetable';

export default function AddClassPeriodDrawer({
    isOpen,
    onClose,
    classroom,
    subjects = [],
    teachers = [],
    editingSlot = null,
    onSaved,
}) {
    const [subjectId, setSubjectId] = useState('');
    const [teacherId, setTeacherId] = useState('');
    const [selectedDays, setSelectedDays] = useState(['Monday']);
    const [startTime, setStartTime] = useState('07:30');
    const [endTime, setEndTime] = useState('08:30');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setError('');
        if (editingSlot) {
            setSubjectId(String(editingSlot.subject_id || editingSlot.subject?.id || ''));
            setTeacherId(String(editingSlot.teacher_id || editingSlot.teacher?.id || ''));
            setSelectedDays([editingSlot.day_of_week || 'Monday']);
            setStartTime(String(editingSlot.start_time || '07:30').slice(0, 5));
            setEndTime(String(editingSlot.end_time || '08:30').slice(0, 5));
        } else {
            setSubjectId('');
            setTeacherId('');
            setSelectedDays(['Monday']);
            setStartTime('07:30');
            setEndTime('08:30');
        }
    }, [isOpen, editingSlot]);

    const toggleDay = (day) => {
        if (editingSlot) {
            setSelectedDays([day]);
            return;
        }
        setSelectedDays((prev) => {
            const exists = prev.includes(day);
            if (exists && prev.length === 1) return prev;
            return exists ? prev.filter((d) => d !== day) : [...prev, day];
        });
    };

    const eligibleSubjects = useMemo(() => {
        if (!classroom?.grade_level) return subjects;
        const targetGrade = Number(classroom.grade_level);
        return (subjects || []).filter((sub) => {
            if (!subjectAppliesToGrade(sub, targetGrade)) return false;
            if (classroom.curriculum_version && !subjectMatchesCurriculum(sub, classroom.curriculum_version)) {
                return false;
            }
            if (targetGrade >= 11 && sub.strand && classroom.strand && sub.strand !== classroom.strand) {
                return false;
            }
            return true;
        });
    }, [subjects, classroom]);

    const teachersForClassGrade = useMemo(() => {
        if (!classroom?.grade_level) return teachers;
        return (teachers || []).filter((t) => isTeacherAuthorizedForGrade(t, classroom.grade_level));
    }, [teachers, classroom]);

    const anyTeacherQualified = useMemo(() => {
        return teachersForClassGrade.some(
            (t) => Array.isArray(t.qualified_subject_ids) && t.qualified_subject_ids.length > 0
        );
    }, [teachersForClassGrade]);

    const eligibleTeachers = useMemo(() => {
        if (!subjectId) return [];
        return teachersForClassGrade.filter((t) => isTeacherQualifiedForSubject(t, subjectId));
    }, [teachersForClassGrade, subjectId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!subjectId || selectedDays.length === 0 || !startTime || !endTime) {
            setError('Please select subject, day(s), start time, and end time.');
            return;
        }
        if (endTime <= startTime) {
            setError('End time must be later than start time.');
            return;
        }

        setSubmitting(true);
        try {
            if (editingSlot?.id) {
                await srnhsApi.updateSchedule(editingSlot.id, {
                    school_class_id: Number(classroom.id),
                    subject_id: Number(subjectId),
                    teacher_id: teacherId ? Number(teacherId) : null,
                    day_of_week: selectedDays[0],
                    start_time: startTime,
                    end_time: endTime,
                    room: classroom.room || 'Room TBA',
                    session_type: 'lecture',
                });
                notify.success('Class period updated', `${selectedDays[0]} ${startTime}–${endTime} saved.`);
            } else {
                for (const day of selectedDays) {
                    await srnhsApi.createSchedule({
                        school_class_id: Number(classroom.id),
                        subject_id: Number(subjectId),
                        teacher_id: teacherId ? Number(teacherId) : null,
                        day_of_week: day,
                        start_time: startTime,
                        end_time: endTime,
                        room: classroom.room || 'Room TBA',
                        session_type: 'lecture',
                    });
                }
                notify.success(
                    'Class period added',
                    `Scheduled ${startTime}–${endTime} (${selectedDays.map((d) => d.slice(0, 3)).join(', ')}).`
                );
            }

            if (onSaved) await onSaved();
            onClose();
        } catch (err) {
            const msg =
                err.response?.data?.conflicts?.[0]?.message ||
                err.response?.data?.message ||
                err.message ||
                'Unable to save class period due to a schedule conflict.';
            setError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const canSubmit = Boolean(subjectId && selectedDays.length > 0 && startTime && endTime && !submitting);

    return (
        <SlideOverDrawer
            isOpen={isOpen}
            onClose={onClose}
            eyebrow={classroom?.name || 'Class workspace'}
            title={editingSlot ? 'Edit class period' : 'Add class period'}
            subtitle="Choose the subject, teacher, days, and time for this class."
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        form="add-class-period-form"
                        disabled={!canSubmit}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold border-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                        {submitting && <Loader2 size={13} className="animate-spin" />}
                        <span>{editingSlot ? 'Save changes' : 'Add class period'}</span>
                    </button>
                </>
            }
        >
            <form id="add-class-period-form" onSubmit={handleSubmit} className="space-y-4">
                {!anyTeacherQualified && (
                    <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-amber-200/90 text-xs">
                        <div className="font-semibold text-amber-900">Assign teaching subjects first</div>
                        <p className="text-amber-800/85 mt-0.5 mb-0">
                            No teaching subjects are assigned to faculty for this grade yet.
                        </p>
                    </div>
                )}

                {error && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Subject *
                    </label>
                    <select
                        value={subjectId}
                        onChange={(e) => {
                            setSubjectId(e.target.value);
                            setTeacherId('');
                        }}
                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    >
                        <option value="">
                            {eligibleSubjects.length === 0
                                ? 'No teaching subjects available'
                                : 'Select a subject'}
                        </option>
                        {eligibleSubjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                                {sub.name} ({sub.code})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Teacher
                    </label>
                    <select
                        value={teacherId}
                        onChange={(e) => setTeacherId(e.target.value)}
                        disabled={!subjectId}
                        className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white disabled:bg-slate-50 disabled:text-slate-400 border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    >
                        <option value="">
                            {!subjectId
                                ? 'Choose a subject first'
                                : eligibleTeachers.length === 0
                                ? 'TBA (no qualified teacher assigned yet)'
                                : 'Select a teacher (or leave TBA)'}
                        </option>
                        {eligibleTeachers.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name} ({t.specialization || 'Faculty'})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {editingSlot ? 'Day *' : 'Days * (select one or more)'}
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                        {DAYS_OF_WEEK.map((day) => {
                            const active = selectedDays.includes(day);
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => toggleDay(day)}
                                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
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

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Start time *
                        </label>
                        <input
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            End time *
                        </label>
                        <input
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        />
                    </div>
                </div>

                <div className="pt-2">
                    <div className="text-[11px] font-medium text-slate-400">Room</div>
                    <div className="text-xs font-medium text-slate-800 mt-0.5">
                        {classroom?.room || 'Room TBA'} &middot; Set by the class workspace
                    </div>
                </div>

                <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
                    Room, teacher, and section conflicts are checked on save.
                </div>
            </form>
        </SlideOverDrawer>
    );
}
