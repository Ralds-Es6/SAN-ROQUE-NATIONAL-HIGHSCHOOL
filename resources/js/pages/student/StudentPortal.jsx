import React, { useState, useEffect, useMemo } from 'react';
import {
    FileDown,
    BookOpen,
    User,
    Clock,
    MapPin,
    AlertCircle,
    Search,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { formatTime12h } from '../../components/schedules/DynamicKanbanTimetable';
import WeeklyTimetableGrid from '../../components/schedules/WeeklyTimetableGrid';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getEnrollmentStatusMeta } from '../../utils/enrollmentStatus';

export default function StudentPortal({ activeTab = 'schedule' }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [subjectSearch, setSubjectSearch] = useState('');

    const fetchSchedule = async () => {
        setLoading(true);
        try {
            const res = await srnhsApi.getStudentSchedule();
            setData(res || { has_enrollment: false, class_info: null, student: null, data: [] });
        } catch (err) {
            console.error('Error fetching student schedule:', err);
            setData((prev) => prev || { has_enrollment: false, class_info: null, student: null, data: [] });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSchedule();
    }, []);

    const classInfo = data?.class_info;
    const student = data?.student;
    const schedules = data?.data || [];
    const hasEnrollment = Boolean(classInfo && data?.has_enrollment !== false);

    // Unique subjects derived from schedules
    const uniqueSubjects = useMemo(() => {
        const map = new Map();
        schedules.forEach((sched) => {
            const key = sched.subject_id || sched.subject?.id || sched.subject?.name;
            if (!key) return;
            if (!map.has(key)) {
                map.set(key, {
                    id: key,
                    code: sched.subject?.code || 'SUBJ',
                    name: sched.subject?.name || 'Subject',
                    teacher: sched.teacher?.name || 'TBA',
                    room: sched.room || classInfo?.room || 'TBA',
                    periods: [],
                });
            }
            map.get(key).periods.push(
                `${sched.day_of_week?.slice(0, 3)} ${formatTime12h(sched.start_time)}–${formatTime12h(sched.end_time)}`
            );
        });
        return Array.from(map.values());
    }, [schedules, classInfo]);

    const filteredSubjects = useMemo(() => {
        const q = subjectSearch.trim().toLowerCase();
        if (!q) return uniqueSubjects;
        return uniqueSubjects.filter((sub) =>
            [sub.name, sub.code, sub.teacher, sub.room]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(q)
        );
    }, [uniqueSubjects, subjectSearch]);

    if (loading && !data) {
        return <LoadingSpinner text="Loading student schedule..." />;
    }

    const handleDownloadPdf = () => {
        window.print();
    };

    return (
        <div className="space-y-6">
            {/* ── Breadcrumb + Header ── */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Student portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">
                        {activeTab === 'subjects' ? 'Subjects' : 'My schedule'}
                    </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            {activeTab === 'subjects' ? 'My subjects' : 'My schedule'}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            Welcome, {student?.name || 'Student'}.
                        </p>
                    </div>

                    {hasEnrollment && (
                        <button
                            type="button"
                            onClick={handleDownloadPdf}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
                        >
                            <FileDown size={14} className="text-slate-500" />
                            <span>Download PDF</span>
                        </button>
                    )}
                </div>
            </div>

            {!hasEnrollment ? (
                <div className="bg-white border border-slate-200/90 rounded-xl py-14 px-6 text-center max-w-xl mx-auto">
                    <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3">
                        <AlertCircle size={22} />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 m-0">
                        No class section assigned yet
                    </h2>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed mb-0">
                        Your student account is active, and your class timetable will appear here once your school administrator enrolls you into a section.
                    </p>
                </div>
            ) : (
                <>
                    {/* ── Soft Mint Student Class Strip (Exact Figma) ── */}
                    <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-8 flex-1">
                            <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800/75">
                                    GRADE &amp; SECTION
                                </div>
                                <div className="text-sm font-bold text-slate-900 mt-0.5">
                                    {classInfo.name}
                                </div>
                            </div>

                            <div className="sm:border-l sm:border-emerald-200/80 sm:pl-6">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800/75">
                                    ROOM
                                </div>
                                <div className="text-sm font-semibold text-slate-800 mt-0.5">
                                    {classInfo.room || 'TBA'}
                                </div>
                            </div>

                            <div className="sm:border-l sm:border-emerald-200/80 sm:pl-6">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800/75">
                                    CLASS ADVISER
                                </div>
                                <div className="text-sm font-semibold text-slate-800 mt-0.5">
                                    {classInfo.adviser?.name || 'TBA'}
                                </div>
                            </div>
                        </div>

                        {(() => {
                            const statusMeta = getEnrollmentStatusMeta(data?.student, Boolean(classInfo));
                            return (
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${statusMeta.badgeClass}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`} />
                                    {statusMeta.label}
                                </span>
                            );
                        })()}
                    </div>

                    {/* ── Weekly Timetable Section (shown on My schedule tab) ── */}
                    {activeTab !== 'subjects' && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-sm font-bold text-slate-900 m-0">
                                    Weekly timetable
                                </h2>
                                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-500 text-[11px] font-medium">
                                    {schedules.length === 0
                                        ? 'Not scheduled'
                                        : `${schedules.length} period${schedules.length === 1 ? '' : 's'}`}
                                </span>
                            </div>

                            <WeeklyTimetableGrid
                                schedules={schedules}
                                perspective="student"
                                emptyTitle="Your timetable is not ready yet"
                                emptyDescription={`Your school is preparing the class schedule for ${classInfo.name}. Check back here for your subjects and class times.`}
                            />
                        </div>
                    )}

                    {/* ── My Subjects Card ── */}
                    <div className="bg-white border border-slate-200/90 rounded-xl p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                            <div className="flex items-center gap-2">
                                <BookOpen size={15} className="text-[#059669]" />
                                <h3 className="text-sm font-bold text-slate-900 m-0">
                                    My subjects
                                </h3>
                                {uniqueSubjects.length > 0 && (
                                    <span className="text-xs font-medium text-slate-500">
                                        ({filteredSubjects.length}{subjectSearch.trim() ? ` of ${uniqueSubjects.length}` : ''})
                                    </span>
                                )}
                            </div>
                            {uniqueSubjects.length > 0 && (
                                <div className="relative w-full sm:w-64">
                                    <Search
                                        size={13}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="text"
                                        value={subjectSearch}
                                        onChange={(e) => setSubjectSearch(e.target.value)}
                                        placeholder="Search subject, teacher, or room"
                                        className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-[#059669]"
                                    />
                                </div>
                            )}
                        </div>

                        {uniqueSubjects.length === 0 ? (
                            <div className="space-y-1">
                                <p className="text-xs text-slate-500 m-0">
                                    Your subjects and teachers will appear here when your timetable is ready.
                                </p>
                                <p className="text-[11px] text-slate-400 m-0">
                                    Download a PDF copy of your class timetable.
                                </p>
                            </div>
                        ) : filteredSubjects.length === 0 ? (
                            <div className="py-6 text-center text-xs text-slate-400 border-t border-slate-100">
                                No subjects match &ldquo;{subjectSearch}&rdquo;.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 border-t border-slate-100">
                                {filteredSubjects.map((sub) => (
                                    <div
                                        key={sub.id}
                                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-semibold text-slate-900">
                                                    {sub.name}
                                                </span>
                                                <span className="text-[10.5px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                                    {sub.code}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                                                <span className="inline-flex items-center gap-1">
                                                    <User size={11} className="text-slate-400" />
                                                    {sub.teacher}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <MapPin size={11} className="text-slate-400" />
                                                    {sub.room}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            {sub.periods.map((p, idx) => (
                                                <span
                                                    key={idx}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 tabular-nums"
                                                >
                                                    <Clock size={10} className="text-slate-400" />
                                                    {p}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
