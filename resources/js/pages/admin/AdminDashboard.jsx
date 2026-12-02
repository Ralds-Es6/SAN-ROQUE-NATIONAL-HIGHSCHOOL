import React, { useMemo } from 'react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';
import {
    ArrowRight,
    Calendar,
    BarChart3,
    PieChart as PieChartIcon,
    Clock,
    Layers,
    CheckCircle2,
    Plus,
} from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const GRADES = [7, 8, 9, 10, 11, 12];

function getDurationHours(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    const [sh, sm] = String(startTime).trim().slice(0, 5).split(':').map(Number);
    const [eh, em] = String(endTime).trim().slice(0, 5).split(':').map(Number);
    if ([sh, sm, eh, em].some(Number.isNaN)) return 0;
    const diffMins = eh * 60 + em - (sh * 60 + sm);
    return diffMins > 0 ? Math.round((diffMins / 60) * 100) / 100 : 0;
}

function CustomTooltip({ active, payload, label }) {
    if (!active || !payload || payload.length === 0) return null;
    return (
        <div className="bg-[#022C22] text-white px-3 py-2.5 rounded-lg shadow-lg border border-emerald-800 text-xs space-y-1">
            {label && <div className="font-semibold text-emerald-200">{label}</div>}
            {payload.map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4">
                    <span className="text-emerald-100/80">{entry.name}:</span>
                    <span className="font-mono font-bold text-white">{entry.value}</span>
                </div>
            ))}
        </div>
    );
}

function TeacherLoadTooltip({ active, payload }) {
    if (!active || !payload || payload.length === 0) return null;
    const row = payload[0]?.payload;
    if (!row) return null;

    return (
        <div className="bg-[#022C22] text-white px-3.5 py-2.5 rounded-lg shadow-lg border border-emerald-800 text-xs space-y-1.5">
            <div className="font-semibold text-emerald-100">{row.name}</div>
            <div className="flex items-center justify-between gap-4">
                <span className="text-emerald-200/80">Weekly total:</span>
                <span className="font-mono font-bold text-white">
                    {row.weekly_hours} hrs/wk ({row.weekly_classes} classes)
                </span>
            </div>
            <div className="pt-1 border-t border-emerald-800 grid grid-cols-5 gap-2 text-[10px] font-mono text-emerald-100">
                {WEEKDAYS.map((d) => (
                    <div key={d} className="text-center">
                        <div className="text-emerald-300">{d.slice(0, 3)}</div>
                        <div className="font-bold">{row.daily_hours?.[d] ?? 0}h</div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function AdminDashboard({
    workloadData,
    teachers = [],
    classes = [],
    subjects = [],
    schedules = [],
    loading,
    onNavigate,
}) {
    // 1. Weekly Mon-Fri Schedule Distribution
    const weeklyDistribution = useMemo(() => {
        const base =
            Array.isArray(workloadData?.weekly_day_distribution) && workloadData.weekly_day_distribution.length > 0
                ? workloadData.weekly_day_distribution
                : WEEKDAYS.map((day) => {
                      const items = (schedules || []).filter((s) => s.day_of_week === day);
                      const hours = items.reduce((sum, s) => sum + getDurationHours(s.start_time, s.end_time), 0);
                      return { day, sessions: items.length, hours: Math.round(hours * 100) / 100 };
                  });

        return base.map((d) => ({
            ...d,
            shortDay: d.day.slice(0, 3),
        }));
    }, [workloadData, schedules]);

    // 2. Grade 7-12 Student Enrollment vs Seat Capacity
    const gradeDistribution = useMemo(() => {
        if (Array.isArray(workloadData?.grade_level_distribution) && workloadData.grade_level_distribution.length > 0) {
            return workloadData.grade_level_distribution;
        }
        return GRADES.map((gl) => {
            const gradeClasses = (classes || []).filter((c) => Number(c.grade_level) === gl);
            return {
                grade_level: gl,
                label: `Grade ${gl}`,
                sections: gradeClasses.length,
                students: gradeClasses.reduce((sum, c) => sum + (c.students_count ?? c.students?.length ?? 0), 0),
                capacity: gradeClasses.reduce((sum, c) => sum + (c.max_capacity || 45), 0),
            };
        });
    }, [workloadData, classes]);

    // 3. Aggregated Teacher Weekly Load Dataset
    const teacherChartRows = useMemo(() => {
        const summaries = Array.isArray(workloadData?.teacher_summaries) ? workloadData.teacher_summaries : [];
        const rows =
            summaries.length > 0
                ? summaries.map((t) => ({
                      id: t.id ?? t.teacher_id,
                      name: t.name,
                      weekly_hours: Number(t.weekly_hours ?? t.total_hours ?? 0),
                      weekly_classes: Number(t.weekly_classes ?? 0),
                      daily_hours: t.daily_hours || {},
                      max_weekly_hours: Number(t.max_weekly_hours ?? 30),
                  }))
                : (teachers || []).map((t) => {
                      const dailyHours = { Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0 };
                      let classesCount = 0;
                      (schedules || []).forEach((s) => {
                          if (Number(s.teacher_id) === Number(t.id) && dailyHours[s.day_of_week] !== undefined) {
                              dailyHours[s.day_of_week] += getDurationHours(s.start_time, s.end_time);
                              classesCount += 1;
                          }
                      });
                      const totalHrs = Math.round(Object.values(dailyHours).reduce((a, b) => a + b, 0) * 100) / 100;
                      return {
                          id: t.id,
                          name: t.name,
                          weekly_hours: totalHrs,
                          weekly_classes: classesCount,
                          daily_hours: dailyHours,
                          max_weekly_hours: Number(t.max_weekly_hours ?? 30),
                      };
                  });

        return [...rows].sort((a, b) => b.weekly_hours - a.weekly_hours).slice(0, 8);
    }, [workloadData, teachers, schedules]);

    if (loading || !workloadData) {
        return <LoadingSpinner text="Loading academic operations..." />;
    }

    const totalTeachers = workloadData.total_teachers ?? teachers.length ?? 0;
    const totalStudents = workloadData.total_students ?? 0;
    const enrolledStudents = workloadData.enrolled_students ?? 0;
    const unassignedStudents = workloadData.unassigned_students ?? Math.max(0, totalStudents - enrolledStudents);
    const totalClasses = workloadData.total_classes ?? classes.length ?? 0;
    const totalSchedules = workloadData.total_schedules ?? schedules.length ?? 0;
    const totalTeachingHours = workloadData.total_teaching_hours ?? 0;
    const enrollmentRate = totalStudents > 0 ? Math.round((enrolledStudents / totalStudents) * 100) : 0;

    const hasStudents = totalStudents > 0;
    const enrollmentPieData = hasStudents
        ? [
              { name: 'Enrolled Students', value: enrolledStudents, color: '#059669' },
              { name: 'Unassigned Students', value: unassignedStudents, color: '#D97706' },
          ]
        : [{ name: 'No Students Registered', value: 1, color: '#E2E8F0' }];

    const primaryClass = classes[0] || null;
    const primaryTeacher = teachers[0] || null;
    const primaryTeacherHours = teacherChartRows.find((r) => Number(r.id) === Number(primaryTeacher?.id))?.weekly_hours ?? 0;
    const primaryTeacherSubjectsCount = Array.isArray(primaryTeacher?.qualified_subject_ids)
        ? primaryTeacher.qualified_subject_ids.length
        : 0;
    const anyTeacherHasSubjects = teachers.some(
        (t) => Array.isArray(t.qualified_subject_ids) && t.qualified_subject_ids.length > 0
    );

    const primaryClassStudents = primaryClass ? primaryClass.students_count ?? primaryClass.students?.length ?? 0 : 0;
    const primaryClassCap = primaryClass?.max_capacity || 45;
    const primaryClassPct = primaryClass ? Math.min(100, Math.round((primaryClassStudents / primaryClassCap) * 100)) : 0;
    const primaryTeacherPct = primaryTeacher
        ? Math.min(100, Math.round((primaryTeacherHours / (primaryTeacher.max_weekly_hours || 30)) * 100))
        : 0;

    return (
        <div className="space-y-6">
            {/* ── Breadcrumb + Page Header ── */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Dashboard</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Academic operations
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            Enrollment, teaching load, and scheduling for A.Y. 2026–2027.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('schedules')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors cursor-pointer border-0 shrink-0 self-start sm:self-auto"
                    >
                        <Plus size={15} />
                        <span>Create timetable</span>
                    </button>
                </div>
            </div>

            {/* ── Unified 4-Metric Horizontal Bar (Exact Figma) ── */}
            <div className="bg-white border border-slate-200/90 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                <button
                    type="button"
                    onClick={() => onNavigate('students')}
                    className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer bg-transparent border-0 rounded-tl-xl lg:rounded-l-xl"
                >
                    <div className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                        {enrolledStudents}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-2">
                        {enrolledStudents === 1 ? 'Enrolled student' : 'Enrolled students'}
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigate('teachers')}
                    className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer bg-transparent border-0"
                >
                    <div className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                        {totalTeachers}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-2">
                        {totalTeachers === 1 ? 'Active teacher' : 'Active teachers'}
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigate('classrooms')}
                    className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer bg-transparent border-0"
                >
                    <div className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                        {totalClasses}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-2">
                        {totalClasses === 1 ? 'Class & section' : 'Classes & sections'}
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigate('schedules')}
                    className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer bg-transparent border-0 rounded-br-xl lg:rounded-r-xl"
                >
                    <div className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                        {totalSchedules}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-2">
                        Weekly sessions
                    </div>
                </button>
            </div>

            {/* ── Main 2-Column Workspace: Weekly Schedule Volume (Recharts) + Setup Checklist ── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Left 8 Cols: Weekly Schedule Volume (Recharts BarChart) */}
                <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <BarChart3 size={15} className="text-[#059669]" />
                                <h2 className="text-sm font-bold text-slate-900 m-0">
                                    Weekly schedule volume (Mon–Fri)
                                </h2>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                {totalSchedules === 0
                                    ? 'No periods scheduled yet'
                                    : `${totalSchedules} period${totalSchedules === 1 ? '' : 's'} scheduled · ${totalTeachingHours} teaching hrs/week`}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => onNavigate('schedules')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer shrink-0"
                        >
                            <span>View timetables</span>
                            <ArrowRight size={13} />
                        </button>
                    </div>

                    <div className="w-full flex-1 min-h-[260px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={weeklyDistribution} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                                <XAxis
                                    dataKey="shortDay"
                                    tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                                    axisLine={{ stroke: '#E2E8F0' }}
                                    tickLine={false}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fill: '#64748B', fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(5, 150, 105, 0.05)' }} />
                                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                                <Bar dataKey="sessions" name="Class Periods" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={36} />
                                <Bar dataKey="hours" name="Teaching Hours" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={36} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Right 4 Cols: Ready for the first timetable? */}
                <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between">
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 m-0">
                            Ready for the first timetable?
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5 mb-4">
                            Complete these steps to get started.
                        </p>

                        <div className="divide-y divide-slate-100 border-t border-slate-100">
                            <div className="py-3.5 flex items-start gap-3">
                                <span
                                    className={`text-xs font-bold tabular-nums pt-0.5 shrink-0 ${
                                        totalClasses > 0 ? 'text-[#059669]' : 'text-slate-400'
                                    }`}
                                >
                                    01
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-900">
                                            Create a class &amp; section
                                        </span>
                                        {totalClasses > 0 && (
                                            <CheckCircle2 size={14} className="text-[#059669] shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                                        {primaryClass
                                            ? `${primaryClass.name} is ready.`
                                            : 'Add your first grade section.'}
                                    </p>
                                </div>
                            </div>

                            <div className="py-3.5 flex items-start gap-3">
                                <span
                                    className={`text-xs font-bold tabular-nums pt-0.5 shrink-0 ${
                                        anyTeacherHasSubjects ? 'text-[#059669]' : 'text-slate-400'
                                    }`}
                                >
                                    02
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-900">
                                            Assign teaching subjects
                                        </span>
                                        {anyTeacherHasSubjects && (
                                            <CheckCircle2 size={14} className="text-[#059669] shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                                        Choose subjects for your teacher.
                                    </p>
                                </div>
                            </div>

                            <div className="py-3.5 flex items-start gap-3">
                                <span
                                    className={`text-xs font-bold tabular-nums pt-0.5 shrink-0 ${
                                        totalSchedules > 0 ? 'text-[#059669]' : 'text-slate-400'
                                    }`}
                                >
                                    03
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-900">
                                            Build the weekly timetable
                                        </span>
                                        {totalSchedules > 0 && (
                                            <CheckCircle2 size={14} className="text-[#059669] shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                                        Add periods, then check conflicts.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('teachers')}
                        className="mt-4 w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        View teachers
                    </button>
                </div>
            </div>

            {/* ── Bottom 2-Column Summary Cards: Enrollment & Capacity + Teacher Workload ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Enrollment & capacity */}
                <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 m-0 mb-3">
                            Enrollment &amp; capacity
                        </h3>

                        {primaryClass ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-800">
                                        {primaryClass.name}
                                    </span>
                                    <span className="text-slate-500 tabular-nums">
                                        {primaryClassStudents} / {primaryClassCap} seats
                                    </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-[#059669] transition-all"
                                        style={{ width: `${Math.max(primaryClassStudents > 0 ? 4 : 0, primaryClassPct)}%` }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500 m-0">No class sections created yet.</p>
                        )}
                    </div>

                    <div className="flex items-center justify-between pt-4 mt-2 text-xs">
                        <span className="text-slate-500">
                            {primaryClass
                                ? `${Math.max(0, primaryClassCap - primaryClassStudents)} seats available${
                                      totalClasses > 1 ? ` · ${totalClasses} sections total` : ''
                                  }`
                                : 'Add a section to track capacity'}
                        </span>
                        <button
                            type="button"
                            onClick={() =>
                                onNavigate(primaryClass ? `classrooms/${primaryClass.id}` : 'classrooms')
                            }
                            className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                        >
                            <span>Open class</span>
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>

                {/* Teacher workload */}
                <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 m-0 mb-3">
                            Teacher workload
                        </h3>

                        {primaryTeacher ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-800">
                                        {primaryTeacher.name}
                                    </span>
                                    <span className="text-slate-500 tabular-nums">
                                        {primaryTeacherHours} / {primaryTeacher.max_weekly_hours || 30} hrs
                                    </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-[#059669] transition-all"
                                        style={{ width: `${primaryTeacherPct}%` }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500 m-0">No teachers added yet.</p>
                        )}
                    </div>

                    <div className="flex items-center justify-between pt-4 mt-2 text-xs">
                        <span className="text-slate-500">
                            {primaryTeacher
                                ? primaryTeacherSubjectsCount === 0
                                    ? 'No teaching subjects assigned yet'
                                    : `${primaryTeacherSubjectsCount} teaching subject${
                                          primaryTeacherSubjectsCount === 1 ? '' : 's'
                                      } assigned`
                                : 'Add faculty to track workload'}
                        </span>
                        <button
                            type="button"
                            onClick={() => onNavigate('teachers')}
                            className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                        >
                            <span>Assign subjects</span>
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Live Analytics & Charts (Recharts — Styled to Match Figma) ── */}
            <div className="pt-2 space-y-4">
                <div>
                    <h2 className="text-sm font-bold text-slate-900 m-0">
                        Enrollment &amp; faculty analytics
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 mb-0">
                        Live numbers across student placement, grade-level capacity, and faculty weekly teaching hours.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                    <PieChartIcon size={15} className="text-[#059669]" />
                                    <span>Student enrollment ratio</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                    Enrolled vs. unassigned students
                                </p>
                            </div>
                            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-md tabular-nums">
                                {enrollmentRate}% placed
                            </span>
                        </div>

                        <div className="w-full h-[230px] relative">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={enrollmentPieData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="46%"
                                        innerRadius={56}
                                        outerRadius={82}
                                        paddingAngle={hasStudents ? 3 : 0}
                                        stroke="none"
                                    >
                                        {enrollmentPieData.map((entry, idx) => (
                                            <Cell key={idx} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-6">
                                <span className="text-xl font-bold text-slate-900 tabular-nums">
                                    {enrollmentRate}%
                                </span>
                                <span className="text-[10px] font-medium text-slate-400">
                                    {enrolledStudents}/{totalStudents}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                    <Layers size={15} className="text-[#059669]" />
                                    <span>Students vs. capacity</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                    Grades 7–12 seats comparison
                                </p>
                            </div>
                        </div>

                        <div className="w-full h-[230px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={gradeDistribution} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fill: '#64748B', fontSize: 10.5, fontWeight: 500 }}
                                        axisLine={{ stroke: '#E2E8F0' }}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        tick={{ fill: '#64748B', fontSize: 11 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(5, 150, 105, 0.05)' }} />
                                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                                    <Bar dataKey="students" name="Students" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={22} />
                                    <Bar dataKey="capacity" name="Capacity" fill="#CBD5E1" radius={[5, 5, 0, 0]} maxBarSize={22} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                    <Clock size={15} className="text-[#059669]" />
                                    <span>Faculty weekly hours</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                    Hover bar for Mon–Fri hours
                                </p>
                            </div>
                            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-md tabular-nums">
                                {totalTeachingHours} hrs/wk
                            </span>
                        </div>

                        {teacherChartRows.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                                <Calendar size={22} className="text-slate-300 mb-2" />
                                <span>No active faculty records yet.</span>
                            </div>
                        ) : (
                            <div className="w-full h-[230px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={teacherChartRows}
                                        layout="vertical"
                                        margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                                        <XAxis
                                            type="number"
                                            tick={{ fill: '#64748B', fontSize: 11 }}
                                            axisLine={{ stroke: '#E2E8F0' }}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="name"
                                            width={110}
                                            tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <Tooltip content={<TeacherLoadTooltip />} cursor={{ fill: 'rgba(5, 150, 105, 0.05)' }} />
                                        <Bar
                                            dataKey="weekly_hours"
                                            name="Weekly Hours"
                                            fill="#00563F"
                                            radius={[0, 5, 5, 0]}
                                            barSize={18}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
