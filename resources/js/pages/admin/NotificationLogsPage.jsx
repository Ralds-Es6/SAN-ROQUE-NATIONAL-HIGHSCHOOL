import React, { useState } from 'react';
import {
    Mail,
    Search,
    CheckCircle2,
    Clock,
    ShieldCheck,
    Users,
    GraduationCap,
} from 'lucide-react';
import Badge from '../../components/Badge';
import LoadingSpinner from '../../components/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

export default function NotificationLogsPage({ notifications = [], loading }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [filterRole, setFilterRole] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);

    if (loading) {
        return <LoadingSpinner text="Loading email notification audit trail..." />;
    }

    const teacherCount = notifications.filter((n) => n.recipient_role === 'teacher').length;
    const studentCount = notifications.filter((n) => n.recipient_role === 'student').length;

    const filteredLogs = notifications.filter((n) => {
        const matchesRole = filterRole === 'all' || n.recipient_role === filterRole;
        const matchesSearch =
            (n.recipient_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (n.recipient_email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (n.subject || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (n.type || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesRole && matchesSearch;
    });

    return (
        <div className="space-y-5">
            {/* ── Header Card ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                        Notification Logs
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 mb-0">
                        Complete dispatch history of automated schedule publications, room updates, and credential alerts.
                    </p>
                </div>

                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold self-start sm:self-center">
                    <ShieldCheck size={16} className="text-emerald-700" />
                    <span>Gmail SMTP &amp; API Relay Active</span>
                </div>
            </div>

            {/* ── 3-Card KPI Summary Row ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Total Dispatched
                        </div>
                        <div className="text-2xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
                            {notifications.length}
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                        <Mail size={19} />
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Faculty Notices
                        </div>
                        <div className="text-2xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                            {teacherCount}
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                        <Users size={19} />
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Learner Notices
                        </div>
                        <div className="text-2xl font-extrabold text-amber-600 mt-0.5 tabular-nums">
                            {studentCount}
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                        <GraduationCap size={19} />
                    </div>
                </div>
            </div>

            {/* ── Filter Bar + Audit Log Table Card ── */}
            <div className="panel">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100">
                    <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1 self-start">
                        {[
                            { id: 'all', label: `All Recipients (${notifications.length})` },
                            { id: 'teacher', label: `Teachers (${teacherCount})` },
                            { id: 'student', label: `Students (${studentCount})` },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setFilterRole(tab.id);
                                    setCurrentPage(1);
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-0 ${
                                    filterRole === tab.id
                                        ? 'bg-[#00563F] text-white shadow-xs'
                                        : 'bg-transparent text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full sm:w-auto sm:min-w-[260px]">
                        <Search
                            size={15}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Search recipient, email, or subject..."
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full pl-9 pr-4 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                        />
                    </div>
                </div>

                {filteredLogs.length > 0 ? (
                    <div className="table-responsive">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Recipient</th>
                                    <th>Role</th>
                                    <th>Event Type</th>
                                    <th>Email Subject &amp; Preview</th>
                                    <th>Status</th>
                                    <th>Dispatched At</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredLogs
                                    .slice((currentPage - 1) * 10, currentPage * 10)
                                    .map((log) => (
                                        <tr key={log.id}>
                                            <td>
                                                <div className="font-bold text-slate-900">
                                                    {log.recipient_name}
                                                </div>
                                                <div className="text-xs text-slate-500 font-mono">
                                                    {log.recipient_email}
                                                </div>
                                            </td>
                                            <td>
                                                <Badge
                                                    variant={
                                                        log.recipient_role === 'teacher' ? 'info' : 'teal'
                                                    }
                                                >
                                                    {log.recipient_role}
                                                </Badge>
                                            </td>
                                            <td>
                                                <Badge variant="neutral">
                                                    {(log.type || 'notification').replace(/_/g, ' ')}
                                                </Badge>
                                            </td>
                                            <td style={{ maxWidth: '380px' }}>
                                                <div className="font-bold text-slate-900 text-xs">
                                                    {log.subject}
                                                </div>
                                                <div className="text-xs text-slate-500 truncate mt-0.5">
                                                    {log.message}
                                                </div>
                                            </td>
                                            <td>
                                                <Badge
                                                    variant={log.status === 'sent' ? 'success' : 'warning'}
                                                >
                                                    {log.status === 'sent' ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <CheckCircle2 size={12} /> Sent
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1">
                                                            <Clock size={12} /> Queued
                                                        </span>
                                                    )}
                                                </Badge>
                                            </td>
                                            <td>
                                                <div className="text-xs text-slate-500 font-mono">
                                                    {log.sent_at
                                                        ? new Date(log.sent_at).toLocaleString()
                                                        : 'Pending'}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                        <Pagination
                            currentPage={currentPage}
                            totalItems={filteredLogs.length}
                            pageSize={10}
                            onPageChange={setCurrentPage}
                        />
                    </div>
                ) : (
                    <div className="p-12 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200">
                        <Mail size={32} className="mx-auto text-emerald-300 mb-2.5" />
                        <h3 className="text-sm font-bold text-slate-900 m-0">
                            No Notification Logs Found
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 mb-0">
                            No email records match your current search filter.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
