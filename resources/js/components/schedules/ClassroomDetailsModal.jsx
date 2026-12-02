import React, { useState, useMemo, useEffect } from 'react';
import {
    School,
    Users,
    CalendarCheck,
    MapPin,
    User,
    Layers,
    Clock,
    Mail,
    Search,
    Plus,
    Edit3,
    ArrowRightLeft,
    Key,
    BookOpen,
    SlidersHorizontal,
    UserCheck,
    LayoutGrid,
} from 'lucide-react';
import Badge from '../Badge';
import StandardModal from '../modals/StandardModal';
import DynamicKanbanTimetable, { DAYS_OF_WEEK, formatTime12h } from './DynamicKanbanTimetable';
import { getEnrollmentStatusMeta } from '../../utils/enrollmentStatus';

/**
 * ClassroomDetailsModal
 * Popup modal opened when clicking a compact room card on Classroom & Schedules.
 * Provides 3 separate navigation cards:
 *   1. Classroom Overview (Room details, Section info, Assigned teachers, Total enrolled students)
 *   2. Student Profiles (All assigned students & their corresponding profile details)
 *   3. Classroom Timetable (Complete timetable organized by day + optional timetable editor)
 */
export default function ClassroomDetailsModal({
    isOpen,
    onClose,
    classroom = null,
    students = [],
    schedules = [],
    classes = [],
    subjects = [],
    teachers = [],
    onRefreshData,
    onEnrollStudent,
    onEditStudent,
    onTransferStudent,
    onResetStudentPassword,
    onPreviewStudentSchedule,
    onOpenFullClassroomPage,
}) {
    const [activeSection, setActiveSection] = useState('overview'); // 'overview' | 'students' | 'timetable'
    const [studentSearch, setStudentSearch] = useState('');
    const [isEditingTimetable, setIsEditingTimetable] = useState(false);

    useEffect(() => {
        if (!isOpen || !classroom) return;
        setActiveSection('overview');
        setStudentSearch('');
        setIsEditingTimetable(false);
    }, [isOpen, classroom?.id]);

    const classroomStudents = useMemo(() => {
        if (!classroom?.id) return [];
        const targetId = Number(classroom.id);
        return students.filter((s) => Number(s.school_class_id) === targetId);
    }, [students, classroom]);

    const filteredStudents = useMemo(() => {
        if (!studentSearch.trim()) return classroomStudents;
        const q = studentSearch.toLowerCase();
        return classroomStudents.filter(
            (s) =>
                (s.name && s.name.toLowerCase().includes(q)) ||
                (s.lrn && s.lrn.toLowerCase().includes(q)) ||
                (s.email && s.email.toLowerCase().includes(q))
        );
    }, [classroomStudents, studentSearch]);

    const classroomSchedules = useMemo(() => {
        if (!classroom?.id) return [];
        const targetId = Number(classroom.id);
        return schedules.filter((s) => Number(s.school_class_id) === targetId);
    }, [schedules, classroom]);

    // Derive unique assigned teachers from schedules (plus Class Adviser if assigned)
    const assignedTeachers = useMemo(() => {
        const map = new Map();
        for (const s of classroomSchedules) {
            const tId = Number(s.teacher_id);
            if (!tId) continue;
            const tObj = s.teacher || teachers.find((t) => Number(t.id) === tId);
            const sObj = s.subject || subjects.find((sub) => Number(sub.id) === Number(s.subject_id));
            if (!map.has(tId)) {
                map.set(tId, {
                    id: tId,
                    name: tObj?.name || 'Assigned Faculty',
                    position: tObj?.position || 'Faculty',
                    specialization: tObj?.specialization || 'General Education',
                    subjects: new Set(),
                    periods: 0,
                });
            }
            const entry = map.get(tId);
            if (sObj?.name) entry.subjects.add(sObj.name);
            entry.periods += 1;
        }
        return Array.from(map.values()).map((item) => ({
            ...item,
            subjectList: Array.from(item.subjects),
        }));
    }, [classroomSchedules, teachers, subjects]);

    if (!isOpen || !classroom) return null;

    const maxCap = classroom.max_capacity || 45;
    const enrolledCount = classroomStudents.length || classroom.students_count || 0;
    const capacityPct = Math.min(100, Math.round((enrolledCount / maxCap) * 100));

    const navCards = [
        {
            id: 'overview',
            title: 'Classroom Overview',
            subtitle: 'Room, section, teachers & total students',
            icon: LayoutGrid,
            stat: `${assignedTeachers.length} Teacher${assignedTeachers.length === 1 ? '' : 's'}`,
        },
        {
            id: 'students',
            title: 'Student Profiles',
            subtitle: 'Enrolled learners & profile records',
            icon: Users,
            stat: `${enrolledCount} Student${enrolledCount === 1 ? '' : 's'}`,
        },
        {
            id: 'timetable',
            title: 'Classroom Timetable',
            subtitle: 'Day-by-day subject schedules',
            icon: CalendarCheck,
            stat: `${classroomSchedules.length} Period${classroomSchedules.length === 1 ? '' : 's'}`,
        },
    ];

    return (
        <StandardModal
            isOpen={Boolean(isOpen && classroom)}
            onClose={onClose}
            title={classroom.name}
            subtitle={`Grade ${classroom.grade_level} • ${classroom.strand || 'JHS General'} • ${classroom.room || 'Room TBA'}`}
            icon={School}
            maxWidthClass="max-w-4xl"
            zIndexClass="z-[9980]"
            bodyClassName="p-0 flex flex-col flex-1 overflow-hidden"
            ariaLabelledBy="classroom-details-modal-title"
            headerActions={onOpenFullClassroomPage ? (
                <button
                    type="button"
                    onClick={() => {
                        onClose();
                        onOpenFullClassroomPage(classroom.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer transition-colors"
                >
                    <SlidersHorizontal size={14} />
                    <span className="hidden sm:inline">Settings</span>
                </button>
            ) : null}
            footer={(
                <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer"
                >
                    Close
                </button>
            )}
        >
                {/* 3 Separate Navigation Cards */}
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {navCards.map(({ id, title, subtitle, icon: Icon, stat }) => {
                            const isActive = activeSection === id;
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => {
                                        setActiveSection(id);
                                        setIsEditingTimetable(false);
                                    }}
                                    className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                                        isActive
                                            ? 'border-emerald-600 bg-emerald-50/60 text-slate-900'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                    }`}
                                >
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div
                                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                                isActive
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            <Icon size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-extrabold text-slate-900">
                                                {title}
                                            </div>
                                            <div className="text-[11px] mt-0.5 truncate text-slate-500">
                                                {subtitle}
                                            </div>
                                        </div>
                                    </div>
                                    <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                                            isActive
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                                        }`}
                                    >
                                        {stat}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-y-auto p-6 bg-white">
                    {/* =========================================================
                        CARD 1: CLASSROOM OVERVIEW
                       ========================================================= */}
                    {activeSection === 'overview' && (
                        <div className="space-y-6">
                            {/* Room & Section Details Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {/* Room Details */}
                                <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900 m-0 mb-4 flex items-center gap-2">
                                        <MapPin size={15} className="text-emerald-700" />
                                        <span>Room Details</span>
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Room / Venue</span>
                                            <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                                                {classroom.room || 'Room TBA'}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Schedule Shift</span>
                                            <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                                                {classroom.shift || 'Whole Day Shift'}
                                            </span>
                                        </div>
                                        <div className="sm:col-span-2 pt-2 border-t border-emerald-200/60">
                                            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                                <span className="text-emerald-900">Total Students Enrolled</span>
                                                <span className="text-emerald-950 font-black">
                                                    {enrolledCount} / {maxCap} ({capacityPct}%)
                                                </span>
                                            </div>
                                            <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-emerald-600 rounded-full transition-all"
                                                    style={{ width: `${capacityPct}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Section Information */}
                                <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900 m-0 mb-4 flex items-center gap-2">
                                        <Layers size={15} className="text-emerald-700" />
                                        <span>Section Information</span>
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Section Name</span>
                                            <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                                                {classroom.section || classroom.name}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Grade Level</span>
                                            <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                                                Grade {classroom.grade_level}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Track &amp; Strand</span>
                                            <span className="font-bold text-slate-900 mt-0.5 block">
                                                {classroom.track || (classroom.grade_level >= 11 ? 'Senior High School' : 'Junior High School')} &bull;{' '}
                                                {classroom.strand || 'JHS General'}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] font-extrabold uppercase text-emerald-700">Class Adviser</span>
                                            <span className="font-bold text-slate-900 mt-0.5 block">
                                                {classroom.adviser?.name || 'TBA (Unassigned)'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Assigned Teachers Section */}
                            <div className="bg-white border border-emerald-200 rounded-2xl overflow-hidden">
                                <div className="px-5 py-3.5 bg-emerald-100/70 border-b border-emerald-200 flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-950">
                                        <UserCheck size={15} className="text-emerald-700" />
                                        <span>Assigned Teachers ({assignedTeachers.length})</span>
                                    </div>
                                    <span className="text-[11px] font-bold text-emerald-800">
                                        Total Weekly Sessions: {classroomSchedules.length}
                                    </span>
                                </div>

                                {assignedTeachers.length === 0 ? (
                                    <div className="p-6 text-center text-xs text-slate-500">
                                        No subject teachers scheduled for this classroom yet.
                                    </div>
                                ) : (
                                    <div className="divide-y divide-emerald-100">
                                        {assignedTeachers.map((t) => (
                                            <div
                                                key={t.id}
                                                className="px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs flex items-center justify-center shrink-0">
                                                        {t.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="text-sm font-extrabold text-slate-900">{t.name}</div>
                                                        <div className="text-xs text-slate-500">
                                                            {t.position} &bull; {t.specialization}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 flex-wrap">
                                                    {t.subjectList.map((subj) => (
                                                        <span
                                                            key={subj}
                                                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
                                                        >
                                                            {subj}
                                                        </span>
                                                    ))}
                                                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-slate-100 text-slate-700">
                                                        {t.periods} period{t.periods === 1 ? '' : 's'}/wk
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* =========================================================
                        CARD 2: STUDENT PROFILES
                       ========================================================= */}
                    {activeSection === 'students' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between flex-wrap gap-3">
                                <div className="relative w-full sm:w-auto sm:min-w-[240px] flex-1 sm:max-w-sm">
                                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder={`Search students in ${classroom.name} by name, LRN, email...`}
                                        value={studentSearch}
                                        onChange={(e) => setStudentSearch(e.target.value)}
                                        className="w-full pl-9 pr-3.5 py-2 text-xs bg-emerald-50/40 border border-emerald-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                    />
                                </div>

                                {onEnrollStudent && (
                                    <button
                                        type="button"
                                        onClick={() => onEnrollStudent(classroom.id)}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer shadow-xs transition-colors"
                                    >
                                        <Plus size={14} />
                                        <span>Enroll Student</span>
                                    </button>
                                )}
                            </div>

                            {filteredStudents.length === 0 ? (
                                <div className="p-10 text-center rounded-2xl border border-emerald-200 bg-emerald-50/40">
                                    <Users size={32} className="mx-auto text-emerald-400 mb-2" />
                                    <h4 className="text-sm font-extrabold text-emerald-950 m-0">
                                        No Enrolled Students Found
                                    </h4>
                                    <p className="text-xs text-emerald-800/80 mt-1 mb-0">
                                        {studentSearch
                                            ? 'No student profiles match your search filter.'
                                            : `No students are assigned to ${classroom.name} yet.`}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {filteredStudents.map((s) => {
                                        const statusMeta = getEnrollmentStatusMeta(s, true);
                                        return (
                                            <div
                                                key={s.id}
                                                className="border border-emerald-200 rounded-2xl p-4 bg-emerald-50/30 hover:bg-white transition-colors flex flex-col justify-between gap-3"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-start gap-3 min-w-0">
                                                        <div className="w-10 h-10 rounded-full bg-emerald-700 text-white font-black text-xs flex items-center justify-center shrink-0">
                                                            {s.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'ST'}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-extrabold text-slate-900 truncate">
                                                                {s.name}
                                                            </div>
                                                            <div className="font-mono text-[11px] font-bold text-emerald-700 mt-0.5">
                                                                LRN: {s.lrn}
                                                            </div>
                                                            <div className="text-xs text-slate-500 flex items-center gap-1 mt-1 truncate">
                                                                <Mail size={11} className="text-emerald-600 shrink-0" />
                                                                <span className="truncate">{s.email}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusMeta.badgeClass}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`} />
                                                        {statusMeta.label}
                                                    </span>
                                                </div>

                                                <div className="pt-2.5 border-t border-emerald-100 flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600">
                                                    <span>
                                                        {s.gender || 'Student'} &bull; Grade {classroom.grade_level} ({s.strand || classroom.strand || 'JHS General'})
                                                    </span>

                                                    <div className="inline-flex items-center gap-1">
                                                        {onPreviewStudentSchedule && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onPreviewStudentSchedule(s)}
                                                                title="View Schedule"
                                                                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 border-0 bg-transparent cursor-pointer"
                                                            >
                                                                <CalendarCheck size={14} />
                                                            </button>
                                                        )}
                                                        {onTransferStudent && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onTransferStudent(s)}
                                                                title="Transfer Section"
                                                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border-0 bg-transparent cursor-pointer"
                                                            >
                                                                <ArrowRightLeft size={14} />
                                                            </button>
                                                        )}
                                                        {onResetStudentPassword && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onResetStudentPassword(s)}
                                                                title="Reset Password"
                                                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 border-0 bg-transparent cursor-pointer"
                                                            >
                                                                <Key size={14} />
                                                            </button>
                                                        )}
                                                        {onEditStudent && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onEditStudent(s)}
                                                                title="Edit Student"
                                                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border-0 bg-transparent cursor-pointer"
                                                            >
                                                                <Edit3 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* =========================================================
                        CARD 3: CLASSROOM TIMETABLE (ORGANIZED BY DAY)
                       ========================================================= */}
                    {activeSection === 'timetable' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between flex-wrap gap-3">
                                <div>
                                    <h3 className="text-sm font-black text-emerald-950 m-0">
                                        Weekly Timetable for {classroom.name}
                                    </h3>
                                    <p className="text-xs text-emerald-700/80 m-0 mt-0.5">
                                        {classroomSchedules.length} scheduled period(s) organized Monday through Friday.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsEditingTimetable((v) => !v)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-pointer transition-colors"
                                >
                                    <Edit3 size={14} />
                                    <span>{isEditingTimetable ? 'Back to Day View' : 'Manage Timetable'}</span>
                                </button>
                            </div>

                            {isEditingTimetable ? (
                                <DynamicKanbanTimetable
                                    schedules={classroomSchedules}
                                    allSchoolSchedules={schedules}
                                    classroom={classroom}
                                    classes={classes}
                                    subjects={subjects}
                                    teachers={teachers}
                                    editable={true}
                                    onRefreshData={onRefreshData}
                                />
                            ) : classroomSchedules.length === 0 ? (
                                <div className="p-10 text-center rounded-2xl border border-emerald-200 bg-emerald-50/40">
                                    <CalendarCheck size={32} className="mx-auto text-emerald-400 mb-2" />
                                    <h4 className="text-sm font-extrabold text-emerald-950 m-0">
                                        No Timetable Entries Yet
                                    </h4>
                                    <p className="text-xs text-emerald-800/80 mt-1 mb-0">
                                        Click &quot;Manage Timetable&quot; above to add subject schedules for this classroom.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {DAYS_OF_WEEK.map((day) => {
                                        const daySlots = classroomSchedules
                                            .filter((s) => s.day_of_week === day)
                                            .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
                                        return (
                                            <div
                                                key={day}
                                                className="rounded-2xl border border-emerald-200 bg-emerald-50/40 overflow-hidden"
                                            >
                                                <div className="px-4 py-2.5 bg-emerald-100/80 border-b border-emerald-200 flex items-center justify-between">
                                                    <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                                                        {day}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-emerald-800 border border-emerald-200">
                                                        {daySlots.length} class{daySlots.length === 1 ? '' : 'es'}
                                                    </span>
                                                </div>

                                                <div className="p-3 space-y-2.5">
                                                    {daySlots.length === 0 ? (
                                                        <div className="text-xs text-slate-400 italic py-4 text-center">
                                                            No scheduled subjects
                                                        </div>
                                                    ) : (
                                                        daySlots.map((slot) => (
                                                            <div
                                                                key={slot.id}
                                                                className="bg-white rounded-xl border border-emerald-200/80 p-3 shadow-2xs"
                                                            >
                                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">
                                                                        <Clock size={11} />
                                                                        {formatTime12h(slot.start_time)} – {formatTime12h(slot.end_time)}
                                                                    </span>
                                                                    <span className="text-[10px] font-bold uppercase text-slate-500">
                                                                        {slot.session_type || 'lecture'}
                                                                    </span>
                                                                </div>
                                                                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5 mt-1.5">
                                                                    <BookOpen size={13} className="text-emerald-600 shrink-0" />
                                                                    <span>{slot.subject?.name || 'Subject'}</span>
                                                                </div>
                                                                <div className="text-[11px] text-slate-600 mt-1 flex items-center justify-between gap-2">
                                                                    <span className="truncate">{slot.teacher?.name || 'Teacher TBA'}</span>
                                                                    <span className="text-emerald-700 font-semibold shrink-0">
                                                                        {slot.room || classroom.room || 'TBA'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
        </StandardModal>
    );
}

