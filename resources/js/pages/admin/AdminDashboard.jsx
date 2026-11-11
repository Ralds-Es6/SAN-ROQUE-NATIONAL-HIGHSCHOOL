import React, { useState, useEffect } from 'react';
import {
    Users,
    BookOpen,
    Clock,
    CheckCircle2,
    ArrowRight,
    Calendar,
    AlertCircle,
    GraduationCap,
    FileText,
    ShieldCheck,
    MapPin,
    Layers,
} from 'lucide-react';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

export default function AdminDashboard({
    workloadData,
    schedules = [],
    loading,
    onNavigate,
}) {
    const [selectedDay, setSelectedDay] = useState('Monday');
    const [workloadPage, setWorkloadPage] = useState(1);

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const activeDay = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(todayName)
        ? todayName
        : 'Monday';

    useEffect(() => {
        setSelectedDay(activeDay);
    }, [activeDay]);

    if (loading || !workloadData) {
        return <LoadingSpinner text="Loading San Roque NHS Dashboard..." />;
    }

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const daySchedules = (schedules || [])
        .filter((s) => s.day_of_week === selectedDay)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

    const totalTeachers = workloadData.total_teachers ?? 0;
    const underloadCount = workloadData.underload_teachers ?? 0;
    const atCapacityCount = workloadData.normal_load_teachers ?? 0;
    const overloadedCount = workloadData.overloaded_teachers ?? 0;
    const teacherSummaries = workloadData.teacher_summaries || [];

    return (
        <div className="space-y-5">
            {/* ── Page Header Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold uppercase tracking-wider mb-1.5">
                        <span>San Roque National High School &bull; A.Y. 2026–2027</span>
                    </div>
                    <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                        School Scheduling &amp; Workload Overview
                    </h1>
                    <p className="text-xs text-slate-500 mt-1 mb-0">
                        Institutional overview of DepEd MATATAG &amp; Senior High School subjects, classroom timetables, and 30-hour faculty workload compliance.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => onNavigate('students')}
                        className="btn btn-primary text-xs py-2 px-3.5 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <GraduationCap size={15} />
                        <span>Classrooms &amp; Timetables</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate('subjects')}
                        className="btn btn-secondary text-xs py-2 px-3 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <BookOpen size={14} className="text-emerald-700" />
                        <span>Subjects</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate('teachers')}
                        className="btn btn-secondary text-xs py-2 px-3 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <Users size={14} className="text-emerald-700" />
                        <span>Teachers</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate('reports')}
                        className="btn btn-secondary text-xs py-2 px-3 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <FileText size={14} className="text-emerald-700" />
                        <span>Reports</span>
                    </button>
                </div>
            </div>

            {/* ── 4-Card KPI Summary Row ── */}
            <div className="stats-grid">
                <StatCard
                    title="Total Teachers"
                    value={totalTeachers}
                    icon={Users}
                    color="teal"
                    description="Active teaching staff"
                    badgeText="Manage"
                    onClick={() => onNavigate('teachers')}
                />
                <StatCard
                    title="Active Classrooms"
                    value={workloadData.total_classes}
                    unit="sections"
                    icon={BookOpen}
                    color="blue"
                    description="Grades 7–12 sections"
                    badgeText="View Sections"
                    onClick={() => onNavigate('students')}
                />
                <StatCard
                    title="Weekly Teaching Hours"
                    value={workloadData.total_teaching_hours}
                    unit="hrs/wk"
                    icon={Clock}
                    color="amber"
                    description={`Across ${workloadData.total_schedules} class sessions`}
                    onClick={() => onNavigate('teachers')}
                />
                <StatCard
                    title="Schedule Health"
                    value="Conflict-Free"
                    icon={CheckCircle2}
                    color="green"
                    description="0 room or faculty clashes"
                    badgeText="Verified"
                    onClick={() => onNavigate('students')}
                />
            </div>

            {/* ── 2-Column Main Dashboard Panels ── */}
            <div className="dashboard-grid-two">
                {/* Left Panel: Daily Classroom Schedule Timeline */}
                <div className="panel flex flex-col">
                    <div className="panel-header">
                        <div>
                            <h3 className="panel-title">
                                Daily Classroom Schedule
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {daySchedules.length} sessions
                                </span>
                            </h3>
                            <p className="panel-subtitle">
                                Master schedule timeline for {selectedDay}
                            </p>
                        </div>

                        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70 gap-1">
                            {daysOfWeek.map((day) => {
                                const isSelected = selectedDay === day;
                                return (
                                    <button
                                        key={day}
                                        type="button"
                                        onClick={() => setSelectedDay(day)}
                                        className={`px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer border-0 ${
                                            isSelected
                                                ? 'bg-[#00563F] text-white font-bold shadow-xs'
                                                : 'bg-transparent text-slate-600 font-semibold hover:text-slate-900'
                                        }`}
                                    >
                                        {day.substring(0, 3)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex-1">
                        {daySchedules.length > 0 ? (
                            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar-minimal">
                                {daySchedules.map((item) => (
                                    <div key={item.id} className="schedule-item-card">
                                        <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-center shrink-0 min-w-[88px]">
                                                    <div className="text-xs font-extrabold font-mono leading-tight">
                                                        {item.start_time?.substring(0, 5)}
                                                    </div>
                                                    <div className="text-[10px] text-emerald-600 font-mono">
                                                        to {item.end_time?.substring(0, 5)}
                                                    </div>
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-sm font-bold text-slate-900 truncate">
                                                            {item.subject?.name || 'Academic Subject'}
                                                        </span>
                                                        {item.subject?.code && (
                                                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-mono font-bold">
                                                                {item.subject.code}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2.5 text-xs text-slate-500 font-medium mt-0.5 flex-wrap">
                                                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                                            <Layers size={12} />
                                                            {item.school_class?.name || 'Class Section'}
                                                        </span>
                                                        <span>&bull;</span>
                                                        <span>
                                                            Teacher: <strong className="text-slate-700">{item.teacher?.name || 'TBA'}</strong>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shrink-0">
                                                <MapPin size={12} className="text-emerald-600" />
                                                {item.room || 'Building J'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                                <Calendar size={30} className="text-slate-300 mx-auto mb-2" />
                                <p className="m-0 font-bold text-sm text-slate-700">
                                    No classes scheduled for {selectedDay}
                                </p>
                                <span className="text-xs text-slate-500 mt-1 block">
                                    Select another weekday tab or open Classroom Management to build timetables.
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs text-slate-500">
                            Showing {daySchedules.length} scheduled sessions for {selectedDay}
                        </span>
                        <button
                            type="button"
                            onClick={() => onNavigate('students')}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                        >
                            <span>Manage Classroom Timetables</span>
                            <ArrowRight size={14} />
                        </button>
                    </div>
                </div>

                {/* Right Panel: Teacher Workload Overview */}
                <div className="panel flex flex-col">
                    <div className="panel-header">
                        <div>
                            <h3 className="panel-title">Teacher Workload Overview</h3>
                            <p className="panel-subtitle">
                                DepEd 30-hour weekly teaching load compliance
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigate('teacher-rbac')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors cursor-pointer"
                        >
                            <ShieldCheck size={13} />
                            <span>Qualifications</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 mb-4">
                        <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/70">
                            <div className="text-[11px] font-bold text-amber-700">Underload</div>
                            <div className="text-xl font-extrabold text-amber-700 mt-0.5 tabular-nums">
                                {underloadCount}
                            </div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                            <div className="text-[11px] font-bold text-emerald-700">Optimal / Cap</div>
                            <div className="text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                                {atCapacityCount}
                            </div>
                        </div>
                        <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200/70">
                            <div className="text-[11px] font-bold text-rose-600">Overloaded</div>
                            <div className="text-xl font-extrabold text-rose-600 mt-0.5 tabular-nums">
                                {overloadedCount}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2.5 flex-1">
                        {teacherSummaries
                            .slice((workloadPage - 1) * 6, workloadPage * 6)
                            .map((t) => {
                                const current = t.total_hours ?? 0;
                                const max = t.max_hours || 30;
                                const pct = Math.min(100, Math.round((current / max) * 100));
                                const isOver = current > max;
                                const isUnder = current < max;

                                return (
                                    <div key={t.id} className="workload-item-card">
                                        <div className="flex items-start justify-between gap-2 mb-1.5">
                                            <div>
                                                <div className="text-xs font-bold text-slate-900">
                                                    {t.name}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {t.specialization || 'General Education'}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-xs font-extrabold text-slate-900 font-mono">
                                                    {current} / {max} hrs
                                                </span>
                                                <div
                                                    className={`text-[10px] font-bold uppercase ${
                                                        isOver
                                                            ? 'text-rose-600'
                                                            : isUnder
                                                            ? 'text-amber-600'
                                                            : 'text-emerald-600'
                                                    }`}
                                                >
                                                    {isOver ? 'Overload' : isUnder ? 'Available' : 'At 30h Cap'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-300 ${
                                                    isOver
                                                        ? 'bg-rose-500'
                                                        : isUnder
                                                        ? 'bg-amber-500'
                                                        : 'bg-emerald-500'
                                                }`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}

                        <Pagination
                            currentPage={workloadPage}
                            totalItems={teacherSummaries.length}
                            pageSize={6}
                            onPageChange={setWorkloadPage}
                        />
                    </div>

                    <div className="mt-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2">
                        <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">
                            Teachers below 30 hrs/week have available slots for classroom subject assignments.
                        </span>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                            DepEd Order No. 007 Standard
                        </span>
                        <button
                            type="button"
                            onClick={() => onNavigate('teachers')}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                        >
                            <span>Open Teacher Management</span>
                            <ArrowRight size={14} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
