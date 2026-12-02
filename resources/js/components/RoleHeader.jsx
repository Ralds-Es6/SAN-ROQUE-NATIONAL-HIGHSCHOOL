import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    Menu,
    Search,
    Check,
    RefreshCw,
    Bell,
    LogOut,
    Globe,
    ArrowRight,
} from 'lucide-react';

export default function RoleHeader({
    currentUser,
    onRefresh,
    isRefreshing,
    onLogout,
    onNavigateLanding,
    onNavigateTab,
    onToggleMobileSidebar,
    notifications = [],
    teachers = [],
    classes = [],
    subjects = [],
}) {
    const role = currentUser?.role || 'admin';
    const [searchQuery, setSearchQuery] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const searchRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
            if (searchRef.current && !searchRef.current.contains(e.target)) {
                setSearchFocused(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const portalLabel =
        role === 'admin'
            ? 'Admin portal'
            : role === 'teacher'
            ? 'Teacher portal'
            : 'Student portal';

    // Quick workspace search results
    const quickResults = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return [];
        const items = [];

        if (role === 'admin') {
            const pages = [
                { label: 'Dashboard', sub: 'Academic operations', tab: 'dashboard' },
                { label: 'Students', sub: 'Enrollment & records', tab: 'students' },
                { label: 'Teachers', sub: 'Faculty & workload', tab: 'teachers' },
                { label: 'Classes & sections', sub: 'Sections & advisers', tab: 'classrooms' },
                { label: 'Subjects', sub: 'DepEd subject catalog', tab: 'subjects' },
                { label: 'Timetables', sub: 'Weekly schedules', tab: 'schedules' },
                { label: 'Reports', sub: 'Printable schedules & summaries', tab: 'reports' },
                { label: 'Notifications', sub: 'System notification logs', tab: 'notifications' },
            ];
            pages.forEach((p) => {
                if (p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) {
                    items.push({ type: 'Page', ...p });
                }
            });

            (classes || []).forEach((c) => {
                const hay = [
                    c.name,
                    c.section,
                    c.room,
                    c.strand,
                    c.grade_level ? `grade ${c.grade_level}` : '',
                    c.adviser?.name,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (hay.includes(q)) {
                    items.push({
                        type: 'Class',
                        label: c.name,
                        sub: `Grade ${c.grade_level}${c.section ? ` · ${c.section}` : ''} · ${c.room || 'Room TBA'}`,
                        tab: `classrooms/${c.id}`,
                    });
                }
            });

            (teachers || []).forEach((t) => {
                const hay = [
                    t.name,
                    t.uuid,
                    t.employee_id,
                    t.email,
                    t.contact_number,
                    t.specialization,
                    t.position,
                    t.assigned_grade_level ? `grade ${t.assigned_grade_level}` : '',
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (hay.includes(q)) {
                    items.push({
                        type: 'Teacher',
                        label: t.name,
                        sub: `${t.specialization || t.position || 'Faculty'}${t.assigned_grade_level ? ` · Grade ${t.assigned_grade_level}` : ''}`,
                        tab: 'teachers',
                    });
                }
            });

            (subjects || []).forEach((s) => {
                if ((s.name || '').toLowerCase().includes(q) || (s.code || '').toLowerCase().includes(q)) {
                    items.push({
                        type: 'Subject',
                        label: s.name,
                        sub: s.code || 'Subject',
                        tab: 'subjects',
                    });
                }
            });
        } else if (role === 'teacher') {
            [
                { label: 'Overview', sub: 'Your teaching day', tab: 'dashboard' },
                { label: 'My classes', sub: 'Teaching assignments & advisory students', tab: 'classes' },
                { label: 'My schedule', sub: 'Weekly teaching timetable', tab: 'schedule' },
            ].forEach((p) => {
                if (p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) {
                    items.push({ type: 'Page', ...p });
                }
            });
        } else {
            [
                { label: 'My schedule', sub: 'Weekly class timetable', tab: 'schedule' },
                { label: 'Subjects', sub: 'Your enrolled subjects & teachers', tab: 'subjects' },
            ].forEach((p) => {
                if (p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) {
                    items.push({ type: 'Page', ...p });
                }
            });
        }

        return items.slice(0, 10);
    }, [searchQuery, role, classes, teachers, subjects]);

    return (
        <header className="topbar">
            {/* Left: Mobile Menu Toggle + School Name */}
            <div className="flex items-center gap-3 min-w-0 shrink-0">
                {onToggleMobileSidebar && (
                    <button
                        type="button"
                        onClick={onToggleMobileSidebar}
                        aria-label="Toggle navigation menu"
                        className="mobile-menu-btn p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0"
                    >
                        <Menu size={20} />
                    </button>
                )}

                <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900 tracking-tight truncate leading-tight">
                        San Roque National High School
                    </div>
                    <div className="text-[11px] text-slate-500 font-medium hidden sm:block leading-tight mt-0.5">
                        A.Y. 2026–2027
                    </div>
                </div>
            </div>

            {/* Center: Search this workspace */}
            <div ref={searchRef} className="relative flex-1 max-w-md hidden md:block">
                <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search this workspace"
                    className="w-full pl-9 pr-3.5 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-emerald-500/60 rounded-lg outline-none transition-all"
                />

                {searchFocused && searchQuery.trim().length > 0 && (
                    <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-50">
                        {quickResults.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                                No matches for &ldquo;{searchQuery}&rdquo;
                            </div>
                        ) : (
                            quickResults.map((item, idx) => (
                                <button
                                    key={`${item.type}-${item.label}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                        setSearchFocused(false);
                                        setSearchQuery('');
                                        if (onNavigateTab) onNavigateTab(item.tab);
                                    }}
                                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-slate-50 text-left cursor-pointer bg-transparent border-0 transition-colors"
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-slate-900 truncate">
                                            {item.label}
                                        </div>
                                        <div className="text-[11px] text-slate-500 truncate">
                                            {item.sub}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                                            {item.type}
                                        </span>
                                        <ArrowRight size={12} className="text-slate-400" />
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                )}
            </div>

            {/* Right: Sync Status + Bell + Portal Label Dropdown */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                {onRefresh && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        title="Sync live workspace data"
                        className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer bg-transparent border-0 disabled:opacity-50"
                    >
                        {isRefreshing ? (
                            <RefreshCw size={13} className="animate-spin text-emerald-600" />
                        ) : (
                            <Check size={13} className="text-emerald-600" />
                        )}
                        <span>{isRefreshing ? 'Syncing...' : 'All changes synced'}</span>
                    </button>
                )}

                <button
                    type="button"
                    onClick={() => {
                        if (role === 'admin' && onNavigateTab) {
                            onNavigateTab('notifications');
                        }
                    }}
                    title="Notifications"
                    aria-label="Notifications"
                    className="relative flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0"
                >
                    <Bell size={16} strokeWidth={1.9} />
                    {role === 'admin' && notifications.length > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 absolute top-1.5 right-1.5" />
                    )}
                </button>

                {/* Portal Label / Account Menu */}
                <div ref={menuRef} className="relative">
                    <button
                        type="button"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0"
                    >
                        <span>{portalLabel}</span>
                    </button>

                    {menuOpen && (
                        <div className="absolute right-0 top-[calc(100%+6px)] w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-50">
                            {currentUser && (
                                <div className="px-3 py-2 border-b border-slate-100 mb-1">
                                    <div className="text-xs font-semibold text-slate-900 truncate">
                                        {currentUser.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                        {currentUser.email}
                                    </div>
                                </div>
                            )}

                            {onNavigateLanding && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onNavigateLanding();
                                    }}
                                    className="flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer text-left bg-transparent border-0 transition-colors"
                                >
                                    <Globe size={14} className="text-slate-400" />
                                    <span>School home</span>
                                </button>
                            )}

                            {onLogout && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onLogout();
                                    }}
                                    className="flex items-center gap-2 w-full px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg cursor-pointer text-left bg-transparent border-0 transition-colors"
                                >
                                    <LogOut size={14} />
                                    <span>Sign out</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
