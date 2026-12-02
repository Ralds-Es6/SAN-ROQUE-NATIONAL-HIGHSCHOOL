import React, { useState, useEffect, useMemo } from 'react';
import {
    BookOpen,
    Clock,
    MapPin,
    ArrowRight,
    Printer,
    Calendar,
    Search,
    Info,
    SlidersHorizontal,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { formatTime12h } from '../../components/schedules/DynamicKanbanTimetable';
import WeeklyTimetableGrid from '../../components/schedules/WeeklyTimetableGrid';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getEnrollmentStatusMeta } from '../../utils/enrollmentStatus';

export default function TeacherPortal({ activeTab = 'dashboard', onNavigateTab }) {
    const normalizedTab =
        activeTab === 'students' || activeTab === 'loads' ? 'classes' : activeTab || 'dashboard';
    const [localTab, setLocalTab] = useState(normalizedTab);

    useEffect(() => {
        setLocalTab(
            activeTab === 'students' || activeTab === 'loads' ? 'classes' : activeTab || 'dashboard'
        );
    }, [activeTab]);

    const currentTab = localTab;

    const [loadsData, setLoadsData] = useState(null);
    const [scheduleData, setScheduleData] = useState(null);
    const [loading, setLoading] = useState(true);

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const activeDay = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(todayName)
        ? todayName
        : 'Monday';

    // Filter state for My classes
    const [filterSubjectId, setFilterSubjectId] = useState('');
    const [filterClassId, setFilterClassId] = useState('');
    const [rosterSearch, setRosterSearch] = useState('');
    const [assignmentSearch, setAssignmentSearch] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [rosterStudents, setRosterStudents] = useState([]);
    const [loadingRoster, setLoadingRoster] = useState(false);

    const fetchTeacherData = async () => {
        setLoading(true);
        try {
            const [loadsSettled, scheduleSettled, studentsSettled] = await Promise.allSettled([
                srnhsApi.getTeacherLoads(),
                srnhsApi.getTeacherSchedule(),
                srnhsApi.getTeacherStudents({ per_page: 100 }),
            ]);

            const loadsRes =
                loadsSettled.status === 'fulfilled' && loadsSettled.value
                    ? loadsSettled.value
                    : {
                          teacher: {
                              name: 'Faculty Member',
                              position: 'Teacher',
                              specialization: 'General Education',
                              assigned_grade_level: 10,
                              max_weekly_hours: 30,
                              total_assigned_hours: 0,
                          },
                          assignments: [],
                          data: [],
                      };

            const scheduleRes =
                scheduleSettled.status === 'fulfilled' && scheduleSettled.value
                    ? scheduleSettled.value
                    : { teacher: loadsRes.teacher, data: [] };

            const initialStudents =
                studentsSettled.status === 'fulfilled'
                    ? Array.isArray(studentsSettled.value?.data)
                        ? studentsSettled.value.data
                        : Array.isArray(studentsSettled.value)
                        ? studentsSettled.value
                        : []
                    : [];

            setLoadsData(loadsRes);
            setScheduleData(scheduleRes);
            setRosterStudents(initialStudents);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTeacherData();
    }, []);

    const schedules = useMemo(() => scheduleData?.data || [], [scheduleData]);
    const loads = useMemo(() => loadsData?.data || [], [loadsData]);

    const teachingAssignments = useMemo(() => {
        if (Array.isArray(loadsData?.assignments) && loadsData.assignments.length > 0) {
            return loadsData.assignments;
        }
        const map = new Map();
        loads.forEach((l) => {
            const key = `${l.subject_id || 0}_${l.school_class_id || 0}`;
            const matchingSchedules = schedules.filter(
                (s) =>
                    Number(s.subject_id) === Number(l.subject_id) &&
                    Number(s.school_class_id) === Number(l.school_class_id)
            );
            map.set(key, {
                key,
                subject_id: l.subject_id,
                school_class_id: l.school_class_id,
                subject: l.subject,
                school_class: l.school_class,
                teaching_hours: l.teaching_hours,
                schedules: matchingSchedules,
            });
        });
        schedules.forEach((s) => {
            const key = `${s.subject_id || 0}_${s.school_class_id || 0}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    subject_id: s.subject_id,
                    school_class_id: s.school_class_id,
                    subject: s.subject,
                    school_class: s.school_class,
                    teaching_hours: 4,
                    schedules: schedules.filter(
                        (item) =>
                            Number(item.subject_id) === Number(s.subject_id) &&
                            Number(item.school_class_id) === Number(s.school_class_id)
                    ),
                });
            }
        });
        return Array.from(map.values());
    }, [loadsData, loads, schedules]);

    const uniqueSubjects = useMemo(() => {
        const map = new Map();
        teachingAssignments.forEach((a) => {
            if (a.subject && !map.has(a.subject.id)) map.set(a.subject.id, a.subject);
        });
        return Array.from(map.values());
    }, [teachingAssignments]);

    const uniqueClasses = useMemo(() => {
        const map = new Map();
        teachingAssignments.forEach((a) => {
            if (a.school_class && !map.has(a.school_class.id)) map.set(a.school_class.id, a.school_class);
        });
        return Array.from(map.values());
    }, [teachingAssignments]);

    const fetchAssignedStudents = async () => {
        setLoadingRoster(true);
        try {
            const params = { per_page: 100 };
            if (filterSubjectId) params.subject_id = filterSubjectId;
            if (filterClassId) params.school_class_id = filterClassId;
            const res = await srnhsApi.getTeacherStudents(params);
            const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
            setRosterStudents(list);
        } catch (err) {
            console.error('Failed to load assigned students:', err);
            setRosterStudents([]);
        } finally {
            setLoadingRoster(false);
        }
    };

    useEffect(() => {
        if (currentTab === 'classes' && (filterSubjectId || filterClassId)) {
            fetchAssignedStudents();
        }
    }, [currentTab, filterSubjectId, filterClassId]);

    if (loading || !loadsData) {
        return <LoadingSpinner text="Loading teacher workspace..." />;
    }

    const teacher = loadsData.teacher || {};
    const assignedHours = Number(teacher.total_assigned_hours ?? 0);
    const maxWeeklyHours = Number(teacher.max_weekly_hours || 30);
    const hoursPct = Math.min(100, Math.round((assignedHours / maxWeeklyHours) * 100));

    const todaySchedules = schedules
        .filter((s) => s.day_of_week === activeDay)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

    // Determine advisory class from roster or teacher payload
    const advisoryClass =
        teacher.advisory_class ||
        teacher.advised_classes?.[0] ||
        rosterStudents[0]?.school_class ||
        uniqueClasses[0] ||
        null;

    const switchTab = (tabId) => {
        setLocalTab(tabId);
        if (onNavigateTab) onNavigateTab(tabId);
    };

    const filteredRosterStudents = rosterStudents.filter((s) => {
        if (!rosterSearch.trim()) return true;
        const q = rosterSearch.toLowerCase();
        return (
            String(s.name || '').toLowerCase().includes(q) ||
            String(s.email || '').toLowerCase().includes(q) ||
            String(s.uuid || s.lrn || '').toLowerCase().includes(q)
        );
    });

    const teacherMetaLine = [
        teacher.name || 'Faculty Member',
        teacher.specialization || 'General Education',
        teacher.assigned_grade_level ? `Grade ${teacher.assigned_grade_level}` : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <div className="space-y-6">
            {/* ── TAB 1: TEACHER OVERVIEW (Your teaching day) ── */}
            {currentTab === 'dashboard' && (
                <>
                    <div>
                        <div className="text-xs text-slate-400 font-medium mb-2">
                            <span>Teacher portal</span>
                            <span className="mx-1.5">/</span>
                            <span className="text-slate-600">Overview</span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                    Your teaching day
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                                    {teacherMetaLine}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => switchTab('schedule')}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
                            >
                                <Calendar size={14} className="text-slate-500" />
                                <span>View weekly schedule</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Left 8 Columns: Today's classes + Advisory Class */}
                        <div className="lg:col-span-8 space-y-5">
                            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
                                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                                    <h2 className="text-sm font-bold text-slate-900 m-0">
                                        Today&apos;s classes
                                    </h2>
                                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                        {todaySchedules.length} scheduled
                                    </span>
                                </div>

                                {todaySchedules.length === 0 ? (
                                    <div className="py-12 px-6 text-center">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto mb-3">
                                            <Calendar size={19} />
                                        </div>
                                        <div className="text-sm font-bold text-slate-900">
                                            Your teaching day starts here
                                        </div>
                                        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1.5 leading-relaxed mb-0">
                                            No classes have been assigned to your timetable yet. Your subjects, sections, and class times will appear here once they are ready.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100">
                                        {todaySchedules.map((sched) => (
                                            <div
                                                key={sched.id}
                                                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                                            >
                                                <div>
                                                    <div className="text-xs font-semibold text-slate-900">
                                                        {sched.subject?.name || 'Subject'}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                                                        <span>
                                                            {sched.school_class?.name || sched.schoolClass?.name || 'Section'}
                                                        </span>
                                                        <span>&middot;</span>
                                                        <span className="inline-flex items-center gap-1">
                                                            <MapPin size={11} className="text-slate-400" />
                                                            {sched.room || 'Room TBA'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] tabular-nums">
                                                    <Clock size={12} />
                                                    <span>
                                                        {formatTime12h(sched.start_time)} – {formatTime12h(sched.end_time)}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center gap-2 text-[11px] text-slate-500">
                                    <Info size={13} className="text-slate-400 shrink-0" />
                                    <span>Class assignments are managed by your school administrator.</span>
                                </div>
                            </div>

                            {/* Soft Mint Advisory Class Card */}
                            {advisoryClass && (
                                <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl p-5 space-y-4">
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800/75">
                                            YOUR ADVISORY CLASS
                                        </div>
                                        <div className="text-lg font-bold text-slate-900 mt-1">
                                            {advisoryClass.name}
                                        </div>
                                        <div className="text-xs text-slate-600 mt-0.5">
                                            {advisoryClass.room || 'Room TBA'} &middot; {advisoryClass.shift || 'Whole day shift'}
                                        </div>
                                    </div>

                                    <div className="pt-3 border-t border-emerald-200/70 flex items-center justify-between gap-3 text-xs">
                                        <span className="font-semibold text-slate-800">
                                            {rosterStudents.length} enrolled {rosterStudents.length === 1 ? 'student' : 'students'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => switchTab('classes')}
                                            className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                        >
                                            <span>View advisory students</span>
                                            <ArrowRight size={13} />
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="text-[11px] text-slate-400">A.Y. 2026–2027</div>
                        </div>

                        {/* Right 4 Columns: Weekly Teaching Load + Academic Profile */}
                        <div className="lg:col-span-4 space-y-5">
                            <div className="bg-white border border-slate-200/90 rounded-xl p-5">
                                <h3 className="text-sm font-bold text-slate-900 m-0">
                                    Weekly teaching load
                                </h3>
                                <div className="mt-3 flex items-baseline gap-1.5">
                                    <span className="text-3xl font-bold text-slate-900 tabular-nums leading-none">
                                        {assignedHours}
                                    </span>
                                    <span className="text-xs text-slate-500 font-medium">
                                        / {maxWeeklyHours} hours
                                    </span>
                                </div>

                                <div className="mt-3 w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-[#059669] transition-all"
                                        style={{ width: `${hoursPct}%` }}
                                    />
                                </div>

                                <div className="mt-3 space-y-0.5 text-[11px] text-slate-500">
                                    <div>
                                        {assignedHours === 0
                                            ? 'No teaching hours assigned'
                                            : `${schedules.length} weekly class period${schedules.length === 1 ? '' : 's'}`}
                                    </div>
                                    <div className="text-slate-400">
                                        {maxWeeklyHours}-hour weekly workload limit
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-200/90 rounded-xl p-5">
                                <h3 className="text-sm font-bold text-slate-900 m-0 mb-4">
                                    Academic profile
                                </h3>

                                <div className="divide-y divide-slate-100">
                                    <div className="pb-3">
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            FACULTY RANK
                                        </div>
                                        <div className="text-xs font-semibold text-slate-900 mt-1">
                                            {teacher.position || 'Teacher I'}
                                        </div>
                                    </div>

                                    <div className="py-3">
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            SPECIALIZATION
                                        </div>
                                        <div className="text-xs font-semibold text-slate-900 mt-1">
                                            {teacher.specialization || 'General Education'}
                                        </div>
                                    </div>

                                    <div className="pt-3 flex items-center justify-between gap-2">
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            PRIMARY GRADE
                                        </div>
                                        <div className="text-xs font-semibold text-slate-900">
                                            Grade {teacher.assigned_grade_level || '—'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ── TAB 2: MY CLASSES ── */}
            {currentTab === 'classes' && (
                <>
                    <div>
                        <div className="text-xs text-slate-400 font-medium mb-2">
                            <span>Teacher portal</span>
                            <span className="mx-1.5">/</span>
                            <span className="text-slate-600">My classes</span>
                        </div>

                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            My classes
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            Your teaching assignments and advisory students.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Left 4 Cols: Teaching Assignments */}
                        <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900 m-0">
                                    Teaching assignments
                                </h2>
                                <div className="mt-2">
                                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                        {teachingAssignments.length}{' '}
                                        {teachingAssignments.length === 1 ? 'class' : 'classes'}
                                    </span>
                                </div>

                                <div className="my-5 border-t border-slate-100 pt-4">
                                    {teachingAssignments.length > 0 && (
                                        <div className="relative mb-3">
                                            <Search
                                                size={13}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                            />
                                            <input
                                                type="text"
                                                value={assignmentSearch}
                                                onChange={(e) => setAssignmentSearch(e.target.value)}
                                                placeholder="Search subject or section"
                                                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-[#059669]"
                                            />
                                        </div>
                                    )}
                                    {teachingAssignments.length === 0 ? (
                                        <div className="space-y-2 py-2">
                                            <BookOpen size={20} className="text-[#059669]" />
                                            <div className="text-sm font-bold text-slate-900">
                                                No assignments yet
                                            </div>
                                            <p className="text-xs text-slate-500 leading-relaxed m-0">
                                                Your administrator will assign your subjects and sections. They will appear here when ready.
                                            </p>
                                        </div>
                                    ) : (() => {
                                        const q = assignmentSearch.trim().toLowerCase();
                                        const visibleAssignments = q
                                            ? teachingAssignments.filter((a) =>
                                                  [a.subject?.name, a.subject?.code, a.school_class?.name, a.school_class?.room]
                                                      .filter(Boolean)
                                                      .join(' ')
                                                      .toLowerCase()
                                                      .includes(q)
                                              )
                                            : teachingAssignments;

                                        if (visibleAssignments.length === 0) {
                                            return (
                                                <div className="py-5 text-center text-xs text-slate-400">
                                                    No assignments match &ldquo;{assignmentSearch}&rdquo;.
                                                </div>
                                            );
                                        }

                                        return (
                                            <div className="space-y-2">
                                                {visibleAssignments.map((a) => (
                                                    <button
                                                        key={a.key}
                                                        type="button"
                                                        onClick={() => {
                                                            setFilterSubjectId(a.subject_id ? String(a.subject_id) : '');
                                                            setFilterClassId(a.school_class_id ? String(a.school_class_id) : '');
                                                        }}
                                                        className="w-full text-left p-3 rounded-lg border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer bg-white"
                                                    >
                                                        <div className="text-xs font-semibold text-slate-900">
                                                            {a.subject?.name || 'Subject'}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            {a.school_class?.name || 'Section'} &middot;{' '}
                                                            {a.schedules?.length || 0} slot(s)
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Assigned subjects</span>
                                    <span className="font-bold text-slate-900 tabular-nums">
                                        {uniqueSubjects.length}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Assigned sections</span>
                                    <span className="font-bold text-slate-900 tabular-nums">
                                        {uniqueClasses.length}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Right 8 Cols: Advisory Students */}
                        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-xl p-5">
                            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 m-0">
                                        Advisory students
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                        {advisoryClass
                                            ? `${advisoryClass.name} · ${advisoryClass.room || 'Room TBA'}`
                                            : 'Students under your handled classes'}
                                    </p>
                                </div>

                                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#059669] border border-emerald-200/70 text-[11px] font-semibold">
                                    {filteredRosterStudents.length} enrolled
                                </span>
                            </div>

                            {/* Search + Filters bar */}
                            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="relative flex-1">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Search student name or email"
                                        value={rosterSearch}
                                        onChange={(e) => setRosterSearch(e.target.value)}
                                        className="w-full pl-9 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setShowFilters((p) => !p)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                                    >
                                        <SlidersHorizontal size={13} />
                                        <span>Filters</span>
                                    </button>
                                    <span className="text-xs text-slate-500 font-medium">
                                        Grade {teacher.assigned_grade_level || '—'}
                                    </span>
                                </div>
                            </div>

                            {showFilters && (
                                <div className="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <select
                                        value={filterSubjectId}
                                        onChange={(e) => setFilterSubjectId(e.target.value)}
                                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                                    >
                                        <option value="">All assigned subjects</option>
                                        {uniqueSubjects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={filterClassId}
                                        onChange={(e) => setFilterClassId(e.target.value)}
                                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                                    >
                                        <option value="">All assigned sections</option>
                                        {uniqueClasses.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Clean Student Table */}
                            <div className="rounded-lg border border-slate-200/80 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200/80 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                                <th className="py-2.5 px-4">STUDENT</th>
                                                <th className="py-2.5 px-4">CLASS &amp; SECTION</th>
                                                <th className="py-2.5 px-4 text-right">STATUS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {loadingRoster ? (
                                                <tr>
                                                    <td colSpan={3} className="py-8 text-center text-slate-400">
                                                        Loading students...
                                                    </td>
                                                </tr>
                                            ) : filteredRosterStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={3} className="py-8 text-center text-slate-400">
                                                        No students found.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredRosterStudents.map((student) => {
                                                    const statusMeta = getEnrollmentStatusMeta(student, Boolean(student.school_class || advisoryClass));
                                                    return (
                                                    <tr key={student.id} className="hover:bg-slate-50/70">
                                                        <td className="py-3 px-4">
                                                            <div className="font-semibold text-slate-900">
                                                                {student.name}
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                                {student.email}
                                                            </div>
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <div className="font-medium text-slate-800">
                                                                {student.school_class?.name || advisoryClass?.name || 'Section'}
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                                {student.school_class?.room || advisoryClass?.room || 'Room TBA'}
                                                            </div>
                                                        </td>
                                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.badgeClass}`}>
                                                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`} />
                                                                {statusMeta.label}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="mt-3 text-[11px] text-slate-400">
                                Showing {filteredRosterStudents.length} of {rosterStudents.length}{' '}
                                {rosterStudents.length === 1 ? 'student' : 'students'}
                            </div>

                            <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
                                <Info size={13} className="text-slate-400 shrink-0" />
                                <span>Advisory students are shown separately from teaching assignments.</span>
                            </div>
                        </div>
                    </div>

                    {/* Soft Mint Bottom Info Banner */}
                    <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl p-5">
                        <div className="text-sm font-bold text-slate-900">Looking for a class?</div>
                        <p className="text-xs text-slate-600 mt-1 mb-0">
                            If an expected subject or section is missing, ask your school administrator to review your teaching assignments.
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 mb-0">
                            Your weekly timetable updates when class periods are scheduled.
                        </p>
                    </div>
                </>
            )}

            {/* ── TAB 3: MY SCHEDULE ── */}
            {currentTab === 'schedule' && (
                <>
                    <div>
                        <div className="text-xs text-slate-400 font-medium mb-2">
                            <span>Teacher portal</span>
                            <span className="mx-1.5">/</span>
                            <span className="text-slate-600">My schedule</span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                    My schedule
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                                    Your weekly teaching timetable &middot; A.Y. 2026–2027
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
                            >
                                <Printer size={14} className="text-slate-500" />
                                <span>Print schedule</span>
                            </button>
                        </div>
                    </div>

                    {/* Teacher Summary Card */}
                    <div className="bg-white border border-slate-200/90 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <div className="text-sm font-bold text-slate-900">
                                {teacher.name || 'Faculty Member'}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                                {teacher.specialization || 'General Education'} &middot; Grade{' '}
                                {teacher.assigned_grade_level || '—'}
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-500">
                                {schedules.length} scheduled {schedules.length === 1 ? 'period' : 'periods'}
                            </span>
                            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                {schedules.length === 0 ? 'Not scheduled' : 'Scheduled'}
                            </span>
                        </div>
                    </div>

                    {/* Weekly Timetable */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-sm font-bold text-slate-900 m-0">
                                Weekly timetable
                            </h2>
                            <span className="text-xs text-slate-500">Monday to Friday</span>
                        </div>

                        <WeeklyTimetableGrid
                            schedules={schedules}
                            perspective="teacher"
                            emptyTitle="No teaching schedule yet"
                            emptyDescription="Your class periods will appear here once your administrator has assigned and scheduled your classes."
                        />
                    </div>

                    {/* Footer Weekly Load Strip */}
                    <div className="space-y-3 pt-1">
                        {schedules.length === 0 && (
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <Info size={14} className="text-slate-400 shrink-0" />
                                <span>No teaching periods are scheduled yet.</span>
                            </div>
                        )}
                        <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs">
                            <span className="text-slate-500">Weekly teaching load</span>
                            <span className="font-bold text-slate-900 tabular-nums">
                                {assignedHours} / {maxWeeklyHours} hours
                            </span>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
