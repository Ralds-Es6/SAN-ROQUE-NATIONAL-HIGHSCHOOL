import React, { useState, useEffect } from 'react';
import {
    LayoutDashboard,
    Users,
    GraduationCap,
    BookOpen,
    Calendar,
    Mail,
    ChevronLeft,
    ChevronRight,
    Layers,
    ShieldCheck,
    X,
    FileText,
    School,
} from 'lucide-react';

// ─── Role-Based Navigation Items ─────────────────────────────────────────────
const NAV_CONFIG = {
    admin: [
        {
            section: 'Overview',
            items: [
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            ],
        },
        {
            section: 'Academic Management',
            items: [
                { id: 'subjects', label: 'Subject Management', icon: BookOpen },
                { id: 'students', label: 'Classroom Management', icon: GraduationCap },
            ],
        },
        {
            section: 'Faculty & Access',
            items: [
                { id: 'teachers', label: 'Teacher Management', icon: Users },
                { id: 'teacher-rbac', label: 'Subject Qualifications', icon: ShieldCheck },
            ],
        },
        {
            section: 'Reports & System',
            items: [
                { id: 'reports', label: 'Reports', icon: FileText },
                { id: 'notifications', label: 'Notification Logs', icon: Mail },
            ],
        },
    ],
    teacher: [
        {
            section: 'Teacher Portal',
            items: [
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'schedule', label: 'My Schedule', icon: Calendar },
                { id: 'loads', label: 'My Teaching Loads', icon: Layers },
                { id: 'students', label: 'My Students', icon: Users },
            ],
        },
    ],
    student: [
        {
            section: 'Student Portal',
            items: [
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'schedule', label: 'My Class Schedule', icon: Calendar },
                { id: 'subjects', label: 'My Subjects', icon: BookOpen },
                { id: 'classroom', label: 'My Classroom', icon: School },
            ],
        },
    ],
};

export default function Sidebar({
    currentUser,
    activeTab = 'dashboard',
    onNavigateTab,
    isOpenMobile,
    onCloseMobile,
}) {
    const role = currentUser?.role || 'admin';
    const sections = NAV_CONFIG[role] || NAV_CONFIG.admin;

    const [isCollapsed, setIsCollapsed] = useState(() => {
        try {
            return localStorage.getItem('srnhs_sidebar_collapsed') === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('srnhs_sidebar_collapsed', String(isCollapsed));
        } catch {
            // ignore storage errors
        }
    }, [isCollapsed]);

    const handleItemClick = (id) => {
        if (onNavigateTab) {
            onNavigateTab(id);
        }
        if (onCloseMobile) {
            onCloseMobile();
        }
    };

    const roleBadgeLabel =
        role === 'admin'
            ? 'Administrator'
            : role === 'teacher'
            ? 'Faculty Member'
            : 'Student';

    return (
        <>
            {isOpenMobile && (
                <div
                    className="sidebar-backdrop"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside
                aria-label="Sidebar Navigation"
                className={`sidebar transition-all duration-200 select-none ${
                    isCollapsed ? '!w-[4.75rem]' : '!w-[16rem]'
                } ${isOpenMobile ? 'mobile-open' : ''}`}
            >
                {/* Edge Collapse Toggle Button */}
                <button
                    type="button"
                    onClick={() => setIsCollapsed((prev) => !prev)}
                    title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                    aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                    className="sidebar-edge-toggle hidden lg:flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white border-2 border-[#022C22] shadow-md hover:bg-emerald-500 transition-all cursor-pointer absolute -right-3 top-6 z-40"
                >
                    {isCollapsed ? <ChevronRight size={13} strokeWidth={2.5} /> : <ChevronLeft size={13} strokeWidth={2.5} />}
                </button>

                {/* Top Brand Identity */}
                <div className={`px-4 py-4 border-b border-emerald-800/80 ${isCollapsed ? 'flex justify-center' : ''}`}>
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                                <GraduationCap size={20} />
                            </div>
                            {!isCollapsed && (
                                <div className="min-w-0">
                                    <div className="text-sm font-extrabold text-white tracking-tight truncate">
                                        San Roque NHS
                                    </div>
                                    <div className="text-[11px] font-medium text-emerald-300/90 truncate">
                                        {roleBadgeLabel} Portal
                                    </div>
                                </div>
                            )}
                        </div>

                        {isOpenMobile && (
                            <button
                                onClick={onCloseMobile}
                                aria-label="Close navigation menu"
                                className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800/60 transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Navigation Links */}
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar-minimal px-3 py-3">
                    {sections.map((group) => (
                        <div key={group.section} className="mb-4 last:mb-0">
                            {!isCollapsed ? (
                                <div className="nav-section-title">
                                    <span>{group.section}</span>
                                </div>
                            ) : (
                                <div className="h-px bg-emerald-800/60 my-2 mx-2" />
                            )}

                            <div className="space-y-1">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = activeTab === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleItemClick(item.id)}
                                            title={isCollapsed ? item.label : undefined}
                                            className={`nav-item ${isActive ? 'active' : ''} ${
                                                isCollapsed ? '!justify-center !px-0' : ''
                                            }`}
                                        >
                                            <Icon size={17} className="shrink-0" strokeWidth={isActive ? 2.2 : 1.9} />
                                            {!isCollapsed && (
                                                <span className="truncate">{item.label}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Bottom User / School Year Info */}
                <div className="p-3 border-t border-emerald-800/80">
                    {!isCollapsed ? (
                        <div className="rounded-xl bg-emerald-950/80 border border-emerald-800/70 px-3 py-2.5">
                            <div className="text-xs font-bold text-white truncate">
                                {currentUser?.name || 'San Roque NHS'}
                            </div>
                            <div className="text-[11px] text-emerald-300/80 truncate">
                                Academic Year 2026–2027
                            </div>
                        </div>
                    ) : (
                        <div
                            className="w-9 h-9 mx-auto rounded-lg bg-emerald-950 border border-emerald-800 flex items-center justify-center text-xs font-bold text-emerald-200"
                            title={currentUser?.name || 'San Roque NHS'}
                        >
                            {(currentUser?.name || 'SR').slice(0, 2).toUpperCase()}
                        </div>
                    )}
                </div>
            </aside>
        </>
    );
}
