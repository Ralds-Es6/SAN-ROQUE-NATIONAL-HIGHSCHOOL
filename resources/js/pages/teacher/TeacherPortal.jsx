import React, { useState, useEffect } from 'react';
import {
    LayoutDashboard,
    BookOpen,
    Clock,
    Layers,
    MapPin,
    ArrowRight,
    AlertCircle,
    Printer,
    Calendar,
    Users,
    Search,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import DynamicKanbanTimetable from '../../components/schedules/DynamicKanbanTimetable';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import Badge from '../../components/Badge';
import Pagination from '../../components/ui/Pagination';
import NotificationBanner from '../../components/notifications/NotificationBanner';

export default function TeacherPortal({ activeTab = 'dashboard', onNavigateTab }) {
    const [localTab, setLocalTab] = useState(activeTab);
    const currentTab = activeTab || localTab;
    const [loadsCurrentPage, setLoadsCurrentPage] = useState(1);
    const [loadsData, setLoadsData] = useState(null);
    const [scheduleData, setScheduleData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dashboardDay, setDashboardDay] = useState('Monday');

    // Class Roster State
    const [selectedRosterClassId, setSelectedRosterClassId] = useState('');
    const [rosterStudents, setRosterStudents] = useState([]);
    const [loadingRoster, setLoadingRoster] = useState(false);
    const [rosterSearch, setRosterSearch] = useState('');

    const fetchTeacherData = async () => {
        setLoading(true);
        try {
            const [loadsSettled, scheduleSettled] = await Promise.allSettled([
                srnhsApi.getTeacherLoads(),
                srnhsApi.getTeacherSchedule(),
            ]);

            const loadsRes =
                loadsSettled.status === 'fulfilled' && loadsSettled.value
                    ? loadsSettled.value
                    : {
                          teacher: {
                              name: 'Faculty Member',
                              position: 'Teacher',
                              specialization: 'General Education',
                              max_weekly_hours: 30,
                              total_assigned_hours: 0,
                          },
                          data: [],
                      };

            const scheduleRes =
                scheduleSettled.status === 'fulfilled' && scheduleSettled.value
                    ? scheduleSettled.value
                    : { teacher: loadsRes.teacher, data: [] };

            setLoadsData(loadsRes);
            setScheduleData(scheduleRes);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const activeDay = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(todayName)
        ? todayName
        : 'Monday';

    useEffect(() => {
        fetchTeacherData();
    }, []);

    useEffect(() => {
        setDashboardDay(activeDay);
    }, [activeDay]);

    const uniqueAssignedClasses = React.useMemo(() => {
        const list = [];
        const seen = new Set();
        (loadsData?.data || []).forEach((l) => {
            if (l.school_class && !seen.has(l.school_class_id)) {
                seen.add(l.school_class_id);
                list.push(l.school_class);
            }
        });
        (scheduleData?.data || []).forEach((s) => {
            if (s.school_class && !seen.has(s.school_class_id)) {
                seen.add(s.school_class_id);
                list.push(s.school_class);
            }
        });
        return list;
    }, [loadsData, scheduleData]);

    useEffect(() => {
        if (!selectedRosterClassId && uniqueAssignedClasses.length > 0) {
            setSelectedRosterClassId(String(uniqueAssignedClasses[0].id));
        }
    }, [uniqueAssignedClasses, selectedRosterClassId]);

    const fetchRoster = async (classId) => {
        if (!classId) return;
        setLoadingRoster(true);
        try {
            const res = await srnhsApi.getStudents({ school_class_id: classId, per_page: 100 });
            const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
            setRosterStudents(list);
        } catch (err) {
            console.error('Failed to load roster:', err);
        } finally {
            setLoadingRoster(false);
        }
    };

    useEffect(() => {
        if (currentTab === 'students' && selectedRosterClassId) {
            fetchRoster(selectedRosterClassId);
        }
    }, [currentTab, selectedRosterClassId]);

    if (loading || !loadsData) {
        return <LoadingSpinner text="Loading San Roque NHS Teacher Portal..." />;
    }

    const teacher = loadsData.teacher;
    const loads = loadsData.data || [];
    const schedules = scheduleData?.data || [];

    const distinctSubjects = new Set(loads.map((l) => l.subject_id)).size;
    const distinctClasses = new Set(loads.map((l) => l.school_class_id)).size;

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const dashboardDaySchedules = schedules
        .filter((s) => s.day_of_week === dashboardDay)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

    const assignedHours = loadsData.teacher?.total_assigned_hours ?? loadsData.total_hours ?? 0;
    const maxWeeklyHours = teacher.max_weekly_hours || 30;
    const isUnderload = assignedHours < maxWeeklyHours;
    const isAtCapacity = assignedHours === maxWeeklyHours;
    const isOverload = assignedHours > maxWeeklyHours;

    const switchTab = (tabId) => {
        setLocalTab(tabId);
        if (onNavigateTab) onNavigateTab(tabId);
    };

    return (
        <div className="space-y-5">
            {/* ── Faculty Profile Header Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-extrabold text-base shrink-0 shadow-xs">
                        {(teacher.name || 'FM')
                            .split(' ')
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join('')}
                    </div>
                    <div>
                        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider mb-1">
                            <span>Faculty Portal &bull; S.Y. 2026–2027</span>
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                            {teacher.name}
                        </h1>
                        <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>{teacher.position || 'Teacher I'}</span>
                            <span>&bull;</span>
                            <span>
                                Specialization:{' '}
                                <strong className="text-emerald-700">
                                    {teacher.specialization || 'General Education'}
                                </strong>
                            </span>
                            {teacher.assigned_grade_level && (
                                <>
                                    <span>&bull;</span>
                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                        Grade {teacher.assigned_grade_level}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="btn btn-secondary text-xs py-2 px-3.5 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <Printer size={14} className="text-emerald-700" />
                        <span>Print Timetable</span>
                    </button>
                </div>
            </div>

            {/* ── 4-Card KPI Summary Row ── */}
            <div className="stats-grid">
                <StatCard
                    title="Weekly Teaching Load"
                    value={`${assignedHours} / ${maxWeeklyHours}`}
                    unit="hrs"
                    icon={Clock}
                    color={isOverload ? 'rose' : isUnderload ? 'amber' : 'green'}
                    description={
                        isOverload
                            ? 'Exceeds 30h cap'
                            : isUnderload
                            ? `${maxWeeklyHours - assignedHours}h available capacity`
                            : 'Optimal 30h DepEd load'
                    }
                    onClick={() => switchTab('loads')}
                />
                <StatCard
                    title="Assigned Subjects"
                    value={distinctSubjects}
                    icon={BookOpen}
                    color="teal"
                    description="Active subject loads"
                    onClick={() => switchTab('loads')}
                />
                <StatCard
                    title="Handled Sections"
                    value={distinctClasses}
                    icon={Users}
                    color="blue"
                    description="Assigned class sections"
                    onClick={() => switchTab('students')}
                />
                <StatCard
                    title="Weekly Sessions"
                    value={schedules.length}
                    unit="periods"
                    icon={Calendar}
                    color="purple"
                    description="Scheduled class periods"
                    onClick={() => switchTab('schedule')}
                />
            </div>

            {/* ── TAB 1: DASHBOARD OVERVIEW ── */}
            {currentTab === 'dashboard' && (
                <div className="space-y-5">
                    {isOverload ? (
                        <NotificationBanner
                            variant="warning"
                            badge="OVERLOAD ALERT"
                            title="Weekly Teaching Cap Exceeded"
                            message={`Your assigned schedule totals ${assignedHours} hrs/week, exceeding the ${maxWeeklyHours}-hour DepEd limit.`}
                            action={{
                                label: 'Inspect Subjects',
                                icon: ArrowRight,
                                onClick: () => switchTab('loads'),
                            }}
                        />
                    ) : (
                        <NotificationBanner
                            variant="schedule"
                            badge={teacher.assigned_grade_level ? `GRADE ${teacher.assigned_grade_level}` : 'ACTIVE'}
                            title="Teaching Timetable Synchronized"
                            message={`You are handling ${distinctClasses} class section(s) and ${distinctSubjects} subject(s) (${assignedHours}/${maxWeeklyHours} weekly hours).`}
                            action={{
                                label: 'Open Weekly Matrix',
                                icon: ArrowRight,
                                onClick: () => switchTab('schedule'),
                            }}
                            dismissible
                        />
                    )}

                    <div className="dashboard-grid-two">
                        {/* Left Panel: Daily Teaching Agenda */}
                        <div className="panel flex flex-col">
                            <div className="panel-header">
                                <div>
                                    <h3 className="panel-title">
                                        Classes Scheduled for {dashboardDay}
                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            {dashboardDaySchedules.length} classes
                                        </span>
                                    </h3>
                                    <p className="panel-subtitle">
                                        Daily teaching agenda and room assignments
                                    </p>
                                </div>

                                <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70 gap-1">
                                    {daysOfWeek.map((day) => {
                                        const isSelected = dashboardDay === day;
                                        return (
                                            <button
                                                key={day}
                                                type="button"
                                                onClick={() => setDashboardDay(day)}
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

                            <div className="space-y-2.5 flex-1">
                                {dashboardDaySchedules.length > 0 ? (
                                    dashboardDaySchedules.map((item) => (
                                        <div key={item.id} className="schedule-item-card flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-center shrink-0 min-w-[88px]">
                                                    <div className="text-xs font-extrabold font-mono">
                                                        {item.start_time?.substring(0, 5)}
                                                    </div>
                                                    <div className="text-[10px] text-emerald-600 font-mono">
                                                        – {item.end_time?.substring(0, 5)}
                                                    </div>
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-sm font-bold text-slate-900 truncate">
                                                        {item.subject?.name}
                                                    </div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        Section:{' '}
                                                        <strong className="text-emerald-700">
                                                            {item.school_class?.name || 'Class Section'}
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shrink-0">
                                                <MapPin size={12} className="text-emerald-600" />
                                                {item.room || 'Building J'}
                                            </span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-12 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                                        <Calendar size={28} className="text-slate-300 mx-auto mb-2" />
                                        <p className="m-0 font-bold text-sm text-slate-700">
                                            No classes scheduled for {dashboardDay}
                                        </p>
                                        <span className="text-xs text-slate-400 mt-1 block">
                                            Select another weekday or open your full weekly timetable.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-xs text-slate-500">
                                    {dashboardDay} &bull; {dashboardDaySchedules.length} period(s)
                                </span>
                                <button
                                    type="button"
                                    onClick={() => switchTab('schedule')}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                                >
                                    <span>Open Full Weekly Grid</span>
                                    <ArrowRight size={14} />
                                </button>
                            </div>
                        </div>

                        {/* Right Panel: Workload & Subject Allocation */}
                        <div className="panel flex flex-col">
                            <div className="panel-header">
                                <div>
                                    <h3 className="panel-title">Workload &amp; Subject Allocation</h3>
                                    <p className="panel-subtitle">
                                        DepEd Order No. 007 weekly teaching load summary
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5 mb-4">
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                    <div className="text-[11px] font-bold text-slate-500">Assigned</div>
                                    <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                                        {assignedHours}h
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                    <div className="text-[11px] font-bold text-slate-500">Remaining</div>
                                    <div className="text-xl font-extrabold text-emerald-700 mt-0.5">
                                        {Math.max(0, maxWeeklyHours - assignedHours)}h
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                    <div className="text-[11px] font-bold text-slate-500">Status</div>
                                    <div
                                        className={`text-sm font-extrabold mt-1 ${
                                            isOverload
                                                ? 'text-rose-600'
                                                : isUnderload
                                                ? 'text-amber-600'
                                                : 'text-emerald-600'
                                        }`}
                                    >
                                        {isOverload ? 'Overload' : isUnderload ? 'Available' : 'At 30h Cap'}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2 flex-1">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Assigned Subject Loads ({loads.length})
                                </div>
                                {loads.slice(0, 4).map((load) => (
                                    <div
                                        key={load.id}
                                        className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold text-slate-900 truncate">
                                                {load.subject?.name}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {load.school_class?.name} &bull; Grade {load.subject?.grade_level}
                                            </div>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shrink-0">
                                            {load.teaching_hours} hrs/wk
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2">
                                <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                                <span className="leading-relaxed">
                                    {isUnderload
                                        ? `You have ${maxWeeklyHours - assignedHours} hrs/week of available teaching capacity under the 30-hour DepEd standard.`
                                        : isAtCapacity
                                        ? 'Optimal 30-hour weekly DepEd teaching load achieved.'
                                        : 'Weekly load exceeds the 30-hour threshold.'}
                                </span>
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => switchTab('students')}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer border-0 bg-transparent"
                                >
                                    <Users size={14} className="text-emerald-600" />
                                    <span>View Class Rosters</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchTab('loads')}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                                >
                                    <span>All Subject Loads</span>
                                    <ArrowRight size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── TAB 2: FULL WEEKLY TIMETABLE GRID ── */}
            {currentTab === 'schedule' && (
                <DynamicKanbanTimetable
                    schedules={schedules}
                    editable={false}
                    perspective="teacher"
                    title={`Faculty Schedule: ${scheduleData?.teacher?.name || teacher?.name || 'My Teaching Timetable'} (A.Y. 2026–2027)`}
                    subtitle="Your assigned teaching periods across all classroom sections, dynamically ordered from earliest morning class to latest session."
                />
            )}

            {/* ── TAB 3: TEACHING LOADS TABLE ── */}
            {currentTab === 'loads' && (
                <div className="panel">
                    <div className="panel-header">
                        <div>
                            <h3 className="panel-title">My Subjects &amp; Weekly Contact Hours</h3>
                            <p className="panel-subtitle">Official faculty load assignment</p>
                        </div>
                        <Badge variant="teal">{loads.length} Assigned Subject(s)</Badge>
                    </div>

                    <div className="table-responsive">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Subject Code</th>
                                    <th>Subject Name</th>
                                    <th>Class Section</th>
                                    <th>Weekly Hours</th>
                                    <th>Scheduled Sessions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loads
                                    .slice((loadsCurrentPage - 1) * 10, loadsCurrentPage * 10)
                                    .map((load) => (
                                        <tr key={load.id}>
                                            <td>
                                                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-xs font-bold">
                                                    {load.subject?.code}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="font-bold text-slate-900">
                                                    {load.subject?.name}
                                                </div>
                                                <div className="text-xs text-slate-500">
                                                    Grade {load.subject?.grade_level}
                                                </div>
                                            </td>
                                            <td>
                                                <Badge variant="neutral">{load.school_class?.name}</Badge>
                                            </td>
                                            <td>
                                                <span className="font-bold text-slate-900">
                                                    {load.teaching_hours} hrs/week
                                                </span>
                                            </td>
                                            <td>
                                                <span className="text-xs font-semibold text-emerald-700">
                                                    {load.schedules?.length || 0} scheduled class(es)
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                        <Pagination
                            currentPage={loadsCurrentPage}
                            totalItems={loads.length}
                            pageSize={10}
                            onPageChange={setLoadsCurrentPage}
                        />
                    </div>
                </div>
            )}

            {/* ── TAB 4: ASSIGNED CLASS ROSTERS (A–Z) ── */}
            {currentTab === 'students' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left 4 Columns: Assigned Section Selector */}
                    <div className="lg:col-span-4 panel space-y-3">
                        <div className="pb-3 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900 m-0">
                                Assigned Class Sections
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                Select a section to inspect its student roster
                            </p>
                        </div>

                        {uniqueAssignedClasses.length === 0 ? (
                            <div className="p-4 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold">
                                No class sections assigned to your account yet.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {uniqueAssignedClasses.map((cls) => {
                                    const isSelected = String(selectedRosterClassId) === String(cls.id);
                                    return (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() => setSelectedRosterClassId(String(cls.id))}
                                            className={`w-full p-3.5 rounded-xl text-left transition-all cursor-pointer border flex items-center justify-between gap-2 ${
                                                isSelected
                                                    ? 'bg-[#00563F] text-white border-emerald-700 shadow-xs'
                                                    : 'bg-slate-50 hover:bg-emerald-50/60 text-slate-800 border-slate-200'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-bold truncate">
                                                    {cls.name}
                                                </div>
                                                <div
                                                    className={`text-[11px] mt-0.5 ${
                                                        isSelected ? 'text-emerald-200' : 'text-slate-500'
                                                    }`}
                                                >
                                                    Room: {cls.room || 'Academic Wing'}
                                                </div>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                                                    isSelected
                                                        ? 'bg-amber-400 text-[#022C22]'
                                                        : 'bg-white text-emerald-800 border border-emerald-200'
                                                }`}
                                            >
                                                Grade {cls.grade_level}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Right 8 Columns: Alphabetical Student Roster Table */}
                    <div className="lg:col-span-8 panel p-0 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 m-0">
                                    Enrolled Students ({rosterStudents.length})
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                    Alphabetical class masterlist (A–Z)
                                </p>
                            </div>

                            <div className="relative min-w-[240px]">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Filter by student name or LRN..."
                                    value={rosterSearch}
                                    onChange={(e) => setRosterSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                />
                            </div>
                        </div>

                        {loadingRoster ? (
                            <div className="p-12 text-center text-xs text-slate-400 font-bold">
                                Loading class masterlist...
                            </div>
                        ) : rosterStudents.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400">
                                No students enrolled in this section yet.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                            <th className="py-3 px-4 w-12 text-center">#</th>
                                            <th className="py-3 px-4">Student Name</th>
                                            <th className="py-3 px-4">LRN</th>
                                            <th className="py-3 px-4">Portal Email</th>
                                            <th className="py-3 px-4 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rosterStudents
                                            .filter((s) => {
                                                if (!rosterSearch.trim()) return true;
                                                const q = rosterSearch.toLowerCase();
                                                return (
                                                    String(s.name || '').toLowerCase().includes(q) ||
                                                    String(s.lrn || '').includes(q)
                                                );
                                            })
                                            .map((student, idx) => (
                                                <tr key={student.id} className="hover:bg-emerald-50/30 transition-colors">
                                                    <td className="py-3 px-4 text-center text-slate-400 font-mono text-[11px]">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="py-3 px-4 font-bold text-slate-900">
                                                        {student.name}
                                                    </td>
                                                    <td className="py-3 px-4 font-mono text-slate-600">
                                                        {student.lrn}
                                                    </td>
                                                    <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                                                        {student.email}
                                                    </td>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                            Enrolled
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
