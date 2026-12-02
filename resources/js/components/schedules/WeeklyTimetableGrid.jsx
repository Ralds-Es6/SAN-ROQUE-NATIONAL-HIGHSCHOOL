import React, { useMemo } from 'react';
import { Calendar, Clock, MapPin, Edit3, Trash2 } from 'lucide-react';
import { formatTime12h, timeToMinutes } from './DynamicKanbanTimetable';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const DEFAULT_HOURS = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];

const PASTEL_PALETTE = [
    'bg-emerald-50 border-emerald-200/90 text-emerald-950',
    'bg-sky-50 border-sky-200/90 text-sky-950',
    'bg-amber-50 border-amber-200/90 text-amber-950',
    'bg-rose-50 border-rose-200/90 text-rose-950',
    'bg-teal-50 border-teal-200/90 text-teal-950',
    'bg-indigo-50 border-indigo-200/90 text-indigo-950',
];

function getToneForSubject(subjectId, subjectCode = '') {
    const seed = Number(subjectId) || String(subjectCode).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return PASTEL_PALETTE[Math.abs(seed) % PASTEL_PALETTE.length];
}

export default function WeeklyTimetableGrid({
    schedules = [],
    perspective = 'section', // 'section' | 'teacher' | 'student' | 'overview'
    emptyTitle = 'No schedule yet',
    emptyDescription = 'Class periods will appear here once scheduled.',
    showIconInEmpty = true,
    hours = DEFAULT_HOURS,
    compact = false,
    editable = false,
    onEditSlot,
    onDeleteSlot,
}) {
    const hasSchedules = Array.isArray(schedules) && schedules.length > 0;

    // Build dynamic time rows when schedules exist (sorted unique start times merged with baseline hours)
    const timeRows = useMemo(() => {
        if (!hasSchedules) return hours;
        const set = new Set(hours.slice(0, compact ? 5 : 8));
        schedules.forEach((s) => {
            const st = String(s.start_time || '').trim().slice(0, 5);
            if (st) {
                const hh = st.slice(0, 2);
                set.add(`${hh}:00`);
            }
        });
        return Array.from(set).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
    }, [schedules, hasSchedules, hours, compact]);

    // Bucket schedules by [hourPrefix][day]
    const slotMap = useMemo(() => {
        const map = {};
        (schedules || []).forEach((item) => {
            const day = item.day_of_week;
            const hh = String(item.start_time || '07:00').trim().slice(0, 2);
            const rowKey = `${hh}:00`;
            if (!map[rowKey]) map[rowKey] = {};
            if (!map[rowKey][day]) map[rowKey][day] = [];
            map[rowKey][day].push(item);
        });
        Object.keys(map).forEach((rk) => {
            Object.keys(map[rk]).forEach((d) => {
                map[rk][d].sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));
            });
        });
        return map;
    }, [schedules]);

    return (
        <div className="relative rounded-xl border border-slate-200/90 bg-white overflow-hidden">
            <div className="overflow-x-auto">
                <div className={compact ? 'min-w-[540px]' : 'min-w-[680px]'}>
                    {/* Column Header Row */}
                    <div className="grid grid-cols-[72px_repeat(5,minmax(0,1fr))] bg-slate-50/90 border-b border-slate-200/80">
                        <div className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            TIME
                        </div>
                        {DAYS.map((day) => (
                            <div
                                key={day}
                                className="px-3 py-2.5 text-[11px] font-semibold text-slate-600 text-center border-l border-slate-200/70"
                            >
                                {compact ? day.slice(0, 3).toUpperCase() : day}
                            </div>
                        ))}
                    </div>

                    {/* Grid Rows */}
                    <div>
                        {timeRows.map((hour) => (
                            <div
                                key={hour}
                                className="grid grid-cols-[72px_repeat(5,minmax(0,1fr))] border-b last:border-b-0 border-slate-100"
                            >
                                <div className="px-3 py-3 text-[11px] font-medium text-slate-400 tabular-nums flex items-start">
                                    {hour}
                                </div>
                                {DAYS.map((day) => {
                                    const cellItems = slotMap[hour]?.[day] || [];
                                    return (
                                        <div
                                            key={day}
                                            className={`p-1.5 border-l border-slate-100 ${
                                                compact ? 'min-h-[48px]' : 'min-h-[54px]'
                                            } space-y-1.5`}
                                        >
                                            {cellItems.map((slot) => {
                                                const tone = getToneForSubject(
                                                    slot.subject_id || slot.subject?.id,
                                                    slot.subject?.code
                                                );
                                                const secondaryLine =
                                                    perspective === 'teacher'
                                                        ? `${slot.school_class?.name || slot.schoolClass?.name || 'Section'}${slot.room ? ` · ${slot.room}` : ''}`
                                                        : perspective === 'overview'
                                                        ? `${slot.school_class?.name || slot.schoolClass?.name || ''} · ${slot.teacher?.name || 'TBA'}`
                                                        : `${slot.teacher?.name || 'TBA'}${slot.room ? ` · ${slot.room}` : ''}`;

                                                return (
                                                    <div
                                                        key={slot.id}
                                                        className={`group relative rounded-lg border px-2.5 py-2 transition-all ${tone}`}
                                                    >
                                                        <div className="flex items-start justify-between gap-1">
                                                            <div className="text-[11px] font-semibold leading-snug truncate">
                                                                {slot.subject?.name || 'Class Period'}
                                                            </div>
                                                            {editable && (
                                                                <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                                                                    {onEditSlot && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onEditSlot(slot)}
                                                                            title="Edit period"
                                                                            className="p-0.5 rounded hover:bg-black/10 text-current cursor-pointer bg-transparent border-0"
                                                                        >
                                                                            <Edit3 size={11} />
                                                                        </button>
                                                                    )}
                                                                    {onDeleteSlot && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onDeleteSlot(slot)}
                                                                            title="Delete period"
                                                                            className="p-0.5 rounded hover:bg-red-500/20 text-red-700 cursor-pointer bg-transparent border-0"
                                                                        >
                                                                            <Trash2 size={11} />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] opacity-80 truncate mt-0.5">
                                                            {secondaryLine}
                                                        </div>
                                                        <div className="flex items-center gap-1 text-[9.5px] opacity-70 mt-1 font-medium tabular-nums">
                                                            <Clock size={9.5} className="shrink-0" />
                                                            <span>
                                                                {formatTime12h(slot.start_time)} – {formatTime12h(slot.end_time)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Centered Empty State Card Overlay (Matches Figma) */}
            {!hasSchedules && (
                <div className="absolute inset-0 top-10 flex items-center justify-center p-4 pointer-events-none">
                    <div className="bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-xl shadow-sm px-6 py-5 max-w-sm w-full text-center pointer-events-auto">
                        {showIconInEmpty && (
                            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto mb-2.5">
                                <Calendar size={18} />
                            </div>
                        )}
                        <div className="text-sm font-bold text-slate-900">{emptyTitle}</div>
                        <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed">
                            {emptyDescription}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
