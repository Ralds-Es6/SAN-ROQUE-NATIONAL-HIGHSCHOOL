import React, { useState, useEffect } from 'react';
import {
    BookOpen,
    User,
    MapPin,
    GraduationCap,
    Calendar,
    Printer,
    ArrowRight,
    School,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import DynamicKanbanTimetable from '../../components/schedules/DynamicKanbanTimetable';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import Badge from '../../components/Badge';
import NotificationBanner from '../../components/notifications/NotificationBanner';

export default function StudentPortal({ activeTab = 'dashboard', onNavigateTab }) {
    const [data, setData] = useState(null);
    const [selectedClassId, setSelectedClassId] = useState(null);
    const [loading, setLoading] = useState(true);

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const defaultDay = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(todayName)
        ? todayName
        : 'Monday';
    const [selectedDay, setSelectedDay] = useState(defaultDay);

    const fetchSchedule = async (classId = null) => {
        setLoading(true);
        try {
            const res = await srnhsApi.getStudentSchedule(classId);
            setData(res || { class_info: null, student: null, data: [] });
            if (!classId && res?.class_info) {
                setSelectedClassId(res.class_info.id);
            }
        } catch (err) {
            console.error('Error fetching student schedule:', err);
            setData((prev) => prev || { class_info: null, student: null, data: [] });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSchedule();
    }, []);

    if (loading && !data) {
        return <LoadingSpinner text="Loading San Roque NHS Student Portal..." />;
    }

    const classInfo = data?.class_info;
    const student = data?.student;
    const schedules = data?.data || [];

    const dailySchedules = schedules
        .filter((s) => s.day_of_week === selectedDay)
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

    const todaySchedules = schedules
        .filter(
            (s) =>
                s.day_of_week ===
                (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(todayName)
                    ? todayName
                    : 'Monday')
        )
        .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

    const distinctSubjects =
        data?.enrolled_subjects && data.enrolled_subjects.length > 0
            ? data.enrolled_subjects
            : (() => {
                  const list = [];
                  const seen = new Set();
                  schedules.forEach((s) => {
                      if (s.subject && !seen.has(s.subject.id)) {
                          seen.add(s.subject.id);
                          list.push({
                              ...s.subject,
                              teacher: s.teacher,
                              room: s.room,
                              is_scheduled: true,
                          });
                      }
                  });
                  return list;
              })();

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

    return (
        <div className="space-y-5">
            {/* ── Student Identity Header Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-xs shrink-0">
                        <GraduationCap size={24} />
                    </div>
                    <div>
                        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider mb-1">
                            <span>Learner Portal &bull; S.Y. 2026–2027</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                                {student ? student.name : classInfo ? classInfo.name : 'My Schedule'}
                            </h1>
                            {(student?.strand || classInfo?.strand) && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                                    {student?.strand || classInfo?.strand} &bull;{' '}
                                    {student?.track || classInfo?.track || 'SHS'}
                                </span>
                            )}
                        </div>
                        <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                            {student?.lrn && (
                                <span>
                                    LRN: <strong className="text-slate-800 font-mono">{student.lrn}</strong>
                                </span>
                            )}
                            {classInfo && (
                                <>
                                    <span>&bull;</span>
                                    <span>
                                        Section: <strong className="text-emerald-700">{classInfo.name}</strong> (Grade{' '}
                                        {classInfo.grade_level})
                                    </span>
                                    <span>&bull;</span>
                                    <span>
                                        Room: <strong className="text-slate-700">{classInfo.room || 'Academic Wing'}</strong>
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn btn-secondary text-xs py-2 px-3.5 rounded-xl font-bold inline-flex items-center gap-1.5 self-start sm:self-center"
                >
                    <Printer size={14} className="text-emerald-700" />
                    <span>Print Timetable</span>
                </button>
            </div>

            {/* ── 4-Card KPI Summary Row ── */}
            <div className="stats-grid">
                <StatCard
                    title="Assigned Section"
                    value={classInfo?.name || 'Unassigned'}
                    icon={School}
                    color="teal"
                    description={classInfo ? `Grade ${classInfo.grade_level} • ${classInfo.room || 'TBA'}` : 'Section placement'}
                    onClick={() => onNavigateTab && onNavigateTab('classroom')}
                />
                <StatCard
                    title="Enrolled Subjects"
                    value={distinctSubjects.length}
                    unit="subjects"
                    icon={BookOpen}
                    color="blue"
                    description="Official curriculum load"
                    onClick={() => onNavigateTab && onNavigateTab('subjects')}
                />
                <StatCard
                    title="Weekly Classes"
                    value={schedules.length}
                    unit="sessions"
                    icon={Calendar}
                    color="amber"
                    description="Scheduled weekly periods"
                    onClick={() => onNavigateTab && onNavigateTab('schedule')}
                />
                <StatCard
                    title="Homeroom Adviser"
                    value={classInfo?.adviser?.name || 'TBA'}
                    icon={User}
                    color="green"
                    description="Assigned section adviser"
                    onClick={() => onNavigateTab && onNavigateTab('classroom')}
                />
            </div>

            {/* ── TAB 1: STUDENT DASHBOARD ── */}
            {activeTab === 'dashboard' && (
                <div className="space-y-5">
                    <NotificationBanner
                        variant="success"
                        badge="ENROLLED"
                        title="Official Class Timetable Synced"
                        message={`Your class schedule for ${classInfo?.name || 'your assigned section'} is active for S.Y. 2026–2027.`}
                        action={
                            onNavigateTab
                                ? {
                                      label: 'Weekly Matrix',
                                      icon: ArrowRight,
                                      onClick: () => onNavigateTab('schedule'),
                                  }
                                : null
                        }
                        dismissible
                    />

                    <div className="dashboard-grid-two">
                        {/* Left Panel: Daily Class Schedule */}
                        <div className="panel flex flex-col">
                            <div className="panel-header">
                                <div>
                                    <h3 className="panel-title">
                                        {selectedDay} Class Schedule
                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            {dailySchedules.length} classes
                                        </span>
                                    </h3>
                                    <p className="panel-subtitle">
                                        Daily classroom subjects and assigned teachers
                                    </p>
                                </div>

                                <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70 gap-1">
                                    {days.map((day) => {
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

                            <div className="space-y-2.5 flex-1">
                                {dailySchedules.length > 0 ? (
                                    dailySchedules.map((item) => (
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
                                                        Teacher:{' '}
                                                        <strong className="text-slate-700">
                                                            {item.teacher?.name || 'TBA'}
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shrink-0">
                                                <MapPin size={12} className="text-emerald-600" />
                                                {item.room || classInfo?.room || 'Building J'}
                                            </span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-12 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                                        <Calendar size={28} className="text-slate-300 mx-auto mb-2" />
                                        <p className="m-0 font-bold text-sm text-slate-700">
                                            No classes scheduled for {selectedDay}
                                        </p>
                                        <span className="text-xs text-slate-400 mt-1 block">
                                            Select another weekday or view your weekly timetable.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-xs text-slate-500">
                                    Today ({todayName}): {todaySchedules.length} scheduled sessions
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onNavigateTab && onNavigateTab('schedule')}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                                >
                                    <span>Open Weekly Timetable</span>
                                    <ArrowRight size={14} />
                                </button>
                            </div>
                        </div>

                        {/* Right Panel: Section & Homeroom Details */}
                        <div className="panel flex flex-col">
                            <div className="panel-header">
                                <div>
                                    <h3 className="panel-title">Section &amp; Homeroom Information</h3>
                                    <p className="panel-subtitle">
                                        Official classroom placement and advisory details
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3 flex-1">
                                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Assigned Section</span>
                                        <span className="font-bold text-slate-900">
                                            {classInfo?.name || 'Unassigned'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Department</span>
                                        <span className="font-bold text-slate-800">
                                            {classInfo?.grade_level >= 11
                                                ? 'Senior High School'
                                                : 'Junior High School'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Room Venue</span>
                                        <span className="font-bold text-emerald-800">
                                            {classInfo?.room || 'Main Academic Wing'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Homeroom Adviser</span>
                                        <span className="font-bold text-slate-900">
                                            {classInfo?.adviser?.name || 'TBA'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Enrolled Subjects</span>
                                        <span className="font-bold text-emerald-700">
                                            {distinctSubjects.length} Subjects
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 text-xs flex items-start gap-2.5">
                                    <AlertCircle size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                                    <span className="leading-relaxed">
                                        All enrolled subjects reflect official DepEd K–12 &amp; MATATAG loads assigned by San Roque NHS administration.
                                    </span>
                                </div>
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-xs text-slate-500">Quarter 1 Active</span>
                                <button
                                    type="button"
                                    onClick={() => onNavigateTab && onNavigateTab('subjects')}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer border-0 bg-transparent"
                                >
                                    <span>View Subjects</span>
                                    <ArrowRight size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── TAB 2: WEEKLY CLASS TIMETABLE MATRIX ── */}
            {activeTab === 'schedule' && (
                <DynamicKanbanTimetable
                    schedules={schedules}
                    classroom={classInfo}
                    editable={false}
                    perspective="student"
                    title={
                        classInfo
                            ? `${classInfo.name} • Weekly Class Timetable (A.Y. 2026–2027)`
                            : 'My Weekly Class Timetable (A.Y. 2026–2027)'
                    }
                    subtitle="Automatically synced from your enrolled classroom and dynamically sorted from earliest morning class to latest session."
                />
            )}

            {/* ── TAB 3: ENROLLED SUBJECTS GRID ── */}
            {activeTab === 'subjects' && (
                <div className="panel">
                    <div className="panel-header">
                        <div>
                            <h3 className="panel-title">My Subjects &amp; Assigned Teachers</h3>
                            <p className="panel-subtitle">Official curriculum load for S.Y. 2026–2027</p>
                        </div>
                        <Badge variant="teal">{distinctSubjects.length} Enrolled Subjects</Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {distinctSubjects.map((sub) => (
                            <div
                                key={sub.id}
                                className="p-5 rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-200/90 hover:border-emerald-400 transition-all flex flex-col justify-between shadow-xs"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2.5">
                                        <span className="px-2.5 py-0.5 rounded-md bg-[#00563F] text-white font-mono text-[11px] font-bold">
                                            {sub.code || 'DEPED'}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {sub.is_scheduled === false ? (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                    Pending Slot
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {sub.scheduled_periods_count || 1} session(s)/wk
                                                </span>
                                            )}
                                            <Badge variant="neutral">{sub.hours_per_week || 4} hrs/wk</Badge>
                                        </div>
                                    </div>

                                    <h4 className="text-base font-bold text-slate-900 m-0 mb-3">
                                        {sub.name}
                                    </h4>

                                    <div className="space-y-1.5 text-xs text-slate-600">
                                        <div className="flex items-center gap-2">
                                            <User size={14} className="text-emerald-600 shrink-0" />
                                            <span>
                                                Teacher:{' '}
                                                <strong className="text-slate-900">
                                                    {sub.teacher?.name || 'Department Faculty'}
                                                </strong>
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <MapPin size={14} className="text-emerald-600 shrink-0" />
                                            <span>
                                                Room:{' '}
                                                <strong className="text-slate-800">
                                                    {sub.room || classInfo?.room || 'TBD'}
                                                </strong>
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between text-[11px] font-bold text-emerald-700">
                                    <span>San Roque NHS Curriculum</span>
                                    <CheckCircle2 size={14} className="text-emerald-600" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ── TAB 4: CLASSROOM & HOMEROOM ADVISORY ── */}
            {activeTab === 'classroom' && (
                <div className="panel">
                    <div className="panel-header">
                        <div>
                            <h3 className="panel-title">My Section &amp; Homeroom Adviser</h3>
                            <p className="panel-subtitle">Homeroom directory and classroom placement</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                                Class Section
                            </div>
                            <div className="text-xl font-extrabold text-emerald-700 mt-1">
                                {classInfo?.name || 'Unassigned'}
                            </div>
                            <div className="text-xs text-slate-600 mt-1.5">
                                Grade Level: <strong>Grade {classInfo?.grade_level}</strong>
                            </div>
                            {classInfo?.strand && (
                                <div className="text-xs text-slate-600 mt-1">
                                    Strand/Track:{' '}
                                    <strong>
                                        {classInfo.strand} &bull; {classInfo.track || 'Academic'}
                                    </strong>
                                </div>
                            )}
                        </div>

                        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                                Classroom Venue
                            </div>
                            <div className="text-xl font-extrabold text-slate-900 mt-1">
                                {classInfo?.room || 'DepEd Academic Wing'}
                            </div>
                            <div className="text-xs text-slate-600 mt-1.5">
                                San Roque National High School Campus
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                                Division of Zamboanga City, Region IX
                            </div>
                        </div>

                        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                                Homeroom Adviser
                            </div>
                            <div className="text-xl font-extrabold text-slate-900 mt-1">
                                {classInfo?.adviser?.name || 'TBA (To Be Assigned)'}
                            </div>
                            <div className="text-xs text-slate-600 mt-1.5">
                                Email: <strong>{classInfo?.adviser?.email || 'N/A'}</strong>
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                                Specialization: {classInfo?.adviser?.specialization || 'General Education'}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
