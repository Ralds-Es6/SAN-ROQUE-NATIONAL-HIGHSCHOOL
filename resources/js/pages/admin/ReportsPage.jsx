import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    FileText,
    Printer,
    Users,
    GraduationCap,
    BookOpen,
    RefreshCw,
    CheckCircle2,
    Search,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import Pagination from '../../components/ui/Pagination';

const REPORT_TYPES = [
    {
        id: 'schedules',
        label: 'Class & Teacher Schedule Report',
        desc: 'Official master timetable of scheduled subjects, sections, rooms, and assigned teachers.',
        icon: FileText,
    },
    {
        id: 'workloads',
        label: 'Teacher Hours Report',
        desc: 'Weekly teaching hours and classes per teacher.',
        icon: Users,
    },
    {
        id: 'rosters',
        label: 'Class Roster Report',
        desc: 'Enrolled students and homeroom advisers per classroom section.',
        icon: GraduationCap,
    },
    {
        id: 'subjects',
        label: 'Subject Offerings Report',
        desc: 'Official curriculum subjects by grade level, track/strand, and weekly hours.',
        icon: BookOpen,
    },
];

const REPORT_PAGE_SIZE = 10;

export default function ReportsPage({ teachers = [], classes = [] }) {
    const [activeReport, setActiveReport] = useState('schedules');
    const [gradeLevel, setGradeLevel] = useState('');
    const [schoolClassId, setSchoolClassId] = useState('');
    const [teacherId, setTeacherId] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [reportData, setReportData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    const fetchReport = useCallback(async () => {
        setLoading(true);
        try {
            const res = await srnhsApi.getReportsSummary({
                report_type: activeReport,
                grade_level: gradeLevel || undefined,
                school_class_id: schoolClassId || undefined,
                teacher_id: teacherId || undefined,
            });
            setReportData(Array.isArray(res?.data) ? res.data : []);
            setCurrentPage(1);
        } catch (err) {
            console.error('Report load error:', err);
            setReportData([]);
        } finally {
            setLoading(false);
        }
    }, [activeReport, gradeLevel, schoolClassId, teacherId]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const handleResetFilters = () => {
        setGradeLevel('');
        setSchoolClassId('');
        setTeacherId('');
        setSearchQuery('');
        setCurrentPage(1);
    };

    const currentReportMeta = REPORT_TYPES.find((r) => r.id === activeReport) || REPORT_TYPES[0];

    const filteredReportData = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return reportData;
        return reportData.filter((row) => {
            const fields = [
                row.name,
                row.code,
                row.section,
                row.room,
                row.day_of_week,
                row.position,
                row.specialization,
                row.department,
                row.strand,
                row.track,
                row.subject_type,
                row.grade_level ? `grade ${row.grade_level}` : '',
                row.assigned_grade_level ? `grade ${row.assigned_grade_level}` : '',
                row.subject?.name,
                row.subject?.code,
                row.teacher?.name,
                row.school_class?.name,
                row.adviser?.name,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return fields.includes(q);
        });
    }, [reportData, searchQuery]);

    const pagedData = filteredReportData.slice(
        (currentPage - 1) * REPORT_PAGE_SIZE,
        currentPage * REPORT_PAGE_SIZE
    );

    return (
        <div className="space-y-5">
            {/* ── Header Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                        Reports &amp; Printable Exports
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 mb-0">
                        Generate, filter, and print official school schedules, teacher workloads, class rosters, and curriculum summaries.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={fetchReport}
                        disabled={loading}
                        className="btn btn-secondary text-xs py-2 px-3.5 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin text-emerald-700' : 'text-emerald-700'} />
                        <span>Refresh</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="btn btn-primary text-xs py-2 px-4 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                        <Printer size={15} />
                        <span>Print Official Report</span>
                    </button>
                </div>
            </div>

            {/* ── 4-Card Report Type Selector Grid ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {REPORT_TYPES.map((rep) => {
                    const Icon = rep.icon;
                    const isActive = activeReport === rep.id;
                    return (
                        <button
                            key={rep.id}
                            type="button"
                            onClick={() => setActiveReport(rep.id)}
                            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                                isActive
                                    ? 'bg-[#00563F] text-white border-emerald-700 shadow-sm'
                                    : 'bg-white hover:bg-emerald-50/40 text-slate-800 border-slate-200/90 shadow-xs'
                            }`}
                        >
                            <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                    isActive
                                        ? 'bg-white/15 text-amber-300'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                            >
                                <Icon size={17} />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-extrabold leading-snug">
                                    {rep.label}
                                </div>
                                <p
                                    className={`text-[11px] leading-relaxed mt-1 mb-0 ${
                                        isActive ? 'text-emerald-100/85' : 'text-slate-500'
                                    }`}
                                >
                                    {rep.desc}
                                </p>
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* ── Filter Bar Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-auto sm:min-w-[220px] flex-1">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Search
                    </label>
                    <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                            placeholder="Search name, code, section, room, or teacher..."
                            className="w-full pl-8 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                        />
                    </div>
                </div>

                <div className="w-full sm:w-auto sm:min-w-[180px] flex-1">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Grade Level
                    </label>
                    <select
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                    >
                        <option value="">All Grade Levels (7–12)</option>
                        {[7, 8, 9, 10, 11, 12].map((g) => (
                            <option key={g} value={g}>
                                Grade {g}
                            </option>
                        ))}
                    </select>
                </div>

                {(activeReport === 'schedules' || activeReport === 'rosters') && (
                    <div className="w-full sm:w-auto sm:min-w-[200px] flex-1">
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Class Section
                        </label>
                        <select
                            value={schoolClassId}
                            onChange={(e) => setSchoolClassId(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                        >
                            <option value="">All Class Sections</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} (Grade {c.grade_level})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {activeReport === 'schedules' && (
                    <div className="w-full sm:w-auto sm:min-w-[200px] flex-1">
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Teacher
                        </label>
                        <select
                            value={teacherId}
                            onChange={(e) => setTeacherId(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                        >
                            <option value="">All Teachers</option>
                            {teachers.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <button
                    type="button"
                    onClick={handleResetFilters}
                    className="py-2 px-3.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border-0"
                >
                    Reset Filters
                </button>
            </div>

            {/* ── Printable Report Table Card ── */}
            <div className="panel p-0 overflow-hidden">
                <div className="p-5 bg-slate-50/70 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                            Republic of the Philippines &bull; Department of Education &bull; Region IX
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 m-0 mt-0.5">
                            {currentReportMeta.label}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 mb-0">
                            San Roque National High School (ID 303812) &bull; Academic Year 2026–2027
                        </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0 self-start sm:self-center">
                        <CheckCircle2 size={13} className="text-emerald-700" />
                        <span>{reportData.length} record(s)</span>
                    </span>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-slate-500 font-semibold">
                        Loading report data...
                    </div>
                ) : reportData.length === 0 ? (
                    <div className="p-12 text-center text-sm text-slate-500">
                        No records match the selected filters.
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            {activeReport === 'schedules' && (
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                            <th className="py-3 px-4">Day &amp; Time</th>
                                            <th className="py-3 px-4">Class Section</th>
                                            <th className="py-3 px-4">Subject</th>
                                            <th className="py-3 px-4">Teacher</th>
                                            <th className="py-3 px-4">Room</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedData.map((row) => (
                                            <tr key={row.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 font-bold text-slate-900">
                                                    <div>{row.day_of_week}</div>
                                                    <div className="text-[11px] text-slate-500 font-mono">
                                                        {String(row.start_time || '').slice(0, 5)} –{' '}
                                                        {String(row.end_time || '').slice(0, 5)}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4 font-bold text-emerald-800">
                                                    {row.school_class?.name || '—'}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <div className="font-bold text-slate-900">
                                                        {row.subject?.name || '—'}
                                                    </div>
                                                    <div className="text-[11px] font-mono text-slate-400">
                                                        {row.subject?.code}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4 font-semibold text-slate-700">
                                                    {row.teacher?.name || 'Unassigned'}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">
                                                    {row.room || row.school_class?.room || 'TBA'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeReport === 'workloads' && (
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                            <th className="py-3 px-4">Employee ID</th>
                                            <th className="py-3 px-4">Teacher Name</th>
                                            <th className="py-3 px-4">Position &amp; Specialization</th>
                                            <th className="py-3 px-4">Department</th>
                                            <th className="py-3 px-4">Weekly Hours</th>
                                            <th className="py-3 px-4">Workload Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedData.map((row) => (
                                            <tr key={row.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 font-mono font-bold text-slate-600">
                                                    {row.employee_id}
                                                </td>
                                                <td className="py-3 px-4 font-bold text-slate-900">
                                                    {row.name}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <div className="font-bold text-slate-800">{row.position}</div>
                                                    <div className="text-[11px] text-slate-500">
                                                        {row.specialization}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4 font-bold text-emerald-700">
                                                    {row.department} (G{row.assigned_grade_level})
                                                </td>
                                                <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                                    {row.assigned_hours} hrs/wk
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        {row.assigned_hours > 0 ? 'Active Load' : 'No Sessions'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeReport === 'rosters' && (
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                            <th className="py-3 px-4">Section Name</th>
                                            <th className="py-3 px-4">Grade Level</th>
                                            <th className="py-3 px-4">Track / Strand</th>
                                            <th className="py-3 px-4">Class Adviser</th>
                                            <th className="py-3 px-4">Room</th>
                                            <th className="py-3 px-4">Enrolled Students</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedData.map((row) => (
                                            <tr key={row.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 font-bold text-slate-900">
                                                    {row.name}
                                                </td>
                                                <td className="py-3 px-4 font-bold text-emerald-700">
                                                    Grade {row.grade_level}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">
                                                    {row.strand || row.track || 'JHS General'}
                                                </td>
                                                <td className="py-3 px-4 font-semibold text-slate-800">
                                                    {row.adviser?.name || 'Unassigned'}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">
                                                    {row.room || 'TBA'}
                                                </td>
                                                <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                                    {row.students_count ?? 0} / {row.max_capacity || 45}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeReport === 'subjects' && (
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                            <th className="py-3 px-4">Subject Code</th>
                                            <th className="py-3 px-4">Subject Title</th>
                                            <th className="py-3 px-4">Grade Level</th>
                                            <th className="py-3 px-4">Classification</th>
                                            <th className="py-3 px-4">Track / Strand</th>
                                            <th className="py-3 px-4">Weekly Hours</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedData.map((row) => (
                                            <tr key={row.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                                                    {row.code}
                                                </td>
                                                <td className="py-3 px-4 font-bold text-slate-900">
                                                    {row.name}
                                                </td>
                                                <td className="py-3 px-4 font-bold text-slate-700">
                                                    Grade {row.grade_level}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">
                                                    {row.subject_type || row.type || 'Core'}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">
                                                    {row.strand || row.track || 'All Sections'}
                                                </td>
                                                <td className="py-3 px-4 font-mono font-bold text-slate-800">
                                                    {row.hours_per_week || 4} hrs/wk
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                        <div className="p-4 border-t border-slate-100">
                            <Pagination
                                currentPage={currentPage}
                                totalItems={filteredReportData.length}
                                pageSize={REPORT_PAGE_SIZE}
                                onPageChange={setCurrentPage}
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
