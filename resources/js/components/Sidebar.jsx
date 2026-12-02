import React, { useState, useEffect } from 'react';
import {
    LayoutDashboard,
    Users,
    GraduationCap,
    BookOpen,
    Calendar,
    ChevronLeft,
    ChevronRight,
    X,
    School,
    LogOut,
    Settings,
} from 'lucide-react';

// ─── Role-Based Navigation Items (Exact Figma Hierarchy + Lucide Icons) ──────
const NAV_CONFIG = {
    admin: [
        {
            section: 'Overview',
            items: [
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            ],
        },
        {
            section: 'People',
            items: [
                { id: 'students', label: 'Students', icon: GraduationCap },
                { id: 'teachers', label: 'Teachers', icon: Users },
            ],
        },
        {
            section: 'Academics',
            items: [
                { id: 'classrooms', label: 'Classes & sections', icon: School },
                { id: 'subjects', label: 'Subjects', icon: BookOpen },
            ],
        },
        {
            section: 'Scheduling',
            items: [
                { id: 'schedules', label: 'Timetables', icon: Calendar },
            ],
        },
    ],
    teacher: [
        {
            section: 'Workspace',
            items: [
                { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
                { id: 'classes', label: 'My classes', icon: Users },
                { id: 'schedule', label: 'My schedule', icon: Calendar },
            ],
        },
    ],
    student: [
        {
            section: 'Workspace',
            items: [
                { id: 'schedule', label: 'My schedule', icon: Calendar },
                { id: 'subjects', label: 'Subjects', icon: BookOpen },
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
    onLogout,
}) {
    const role = currentUser?.role || 'admin';
    const isSubAdmin = Boolean(currentUser?.is_sub_admin);
    const baseSections = NAV_CONFIG[role] || NAV_CONFIG.admin;
    const sections =
        role === 'admin' && !isSubAdmin
            ? [
                  ...baseSections,
                  {
                      section: 'System',
                      items: [{ id: 'settings', label: 'Admin settings', icon: Settings }],
                  },
              ]
            : baseSections;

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

    const portalHeading =
        role === 'admin'
            ? 'ADMIN PORTAL'
            : role === 'teacher'
            ? 'TEACHER PORTAL'
            : 'STUDENT PORTAL';

    const footerPrimary =
        role === 'admin'
            ? isSubAdmin
                ? currentUser?.name || 'Sub-administrator'
                : 'School administrator'
            : currentUser?.name || (role === 'teacher' ? 'Faculty Member' : 'Student');

    const footerSecondary =
        role === 'admin'
            ? isSubAdmin
                ? 'Sub-admin · Enrollment assistant'
                : 'Manage academic operations'
            : role === 'teacher'
            ? [
                  currentUser?.teacher?.specialization,
                  currentUser?.teacher?.assigned_grade_level
                      ? `Grade ${currentUser.teacher.assigned_grade_level}`
                      : null,
              ]
                  .filter(Boolean)
                  .join(' · ') || 'Faculty Workspace'
            : currentUser?.student?.school_class?.name ||
              currentUser?.student?.schoolClass?.name ||
              'Student Workspace';

    const showCompactDesktop = isCollapsed && !isOpenMobile;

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
                    showCompactDesktop ? 'lg:!w-[4.5rem]' : 'lg:!w-[15.5rem]'
                } ${isOpenMobile ? 'mobile-open' : ''}`}
            >
                {/* Edge Collapse Toggle Button */}
                <button
                    type="button"
                    onClick={() => setIsCollapsed((prev) => !prev)}
                    title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                    aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                    className="sidebar-edge-toggle hidden lg:flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white border-2 border-[#022C22] shadow-sm hover:bg-emerald-500 transition-all cursor-pointer absolute -right-3 top-6 z-40"
                >
                    {isCollapsed ? <ChevronRight size={13} strokeWidth={2.5} /> : <ChevronLeft size={13} strokeWidth={2.5} />}
                </button>

                {/* Top Brand Identity */}
                <div className={`px-5 pt-5 pb-4 border-b border-white/10 ${showCompactDesktop ? '!px-2 flex justify-center' : ''}`}>
                    <div className="flex items-center justify-between gap-2">
                        {!showCompactDesktop ? (
                            <div className="min-w-0">
                                <div className="text-[15px] font-extrabold text-white tracking-tight leading-tight">
                                    SAN ROQUE
                                </div>
                                <div className="text-[9.5px] font-semibold text-emerald-200/75 uppercase tracking-[0.12em] mt-0.5">
                                    NATIONAL HIGH SCHOOL
                                </div>
                            </div>
                        ) : (
                            <div className="w-9 h-9 rounded-lg bg-emerald-600/30 border border-emerald-500/40 text-white font-extrabold text-xs flex items-center justify-center">
                                SR
                            </div>
                        )}

                        {isOpenMobile && (
                            <button
                                type="button"
                                onClick={onCloseMobile}
                                aria-label="Close navigation menu"
                                className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Navigation Links */}
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar-minimal px-3 py-4">
                    {!showCompactDesktop && (
                        <div className="px-3 mb-2 text-[10px] font-semibold text-emerald-200/55 uppercase tracking-[0.12em]">
                            {portalHeading}
                        </div>
                    )}

                    {sections.map((group) => (
                        <div key={group.section} className="mb-3 last:mb-0">
                            {!showCompactDesktop ? (
                                <div className="nav-section-title">
                                    <span>{group.section}</span>
                                </div>
                            ) : (
                                <div className="h-px bg-white/10 my-2.5 mx-2" />
                            )}

                            <div className="space-y-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = activeTab === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleItemClick(item.id)}
                                            title={showCompactDesktop ? item.label : undefined}
                                            className={`nav-item ${isActive ? 'active' : ''} ${
                                                showCompactDesktop ? '!justify-center !px-0' : ''
                                            }`}
                                        >
                                            <Icon size={16} className="shrink-0 opacity-90" strokeWidth={isActive ? 2.2 : 1.8} />
                                            {!showCompactDesktop && (
                                                <span className="truncate">{item.label}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Bottom User Identity & Sign Out */}
                <div className="px-4 py-4 border-t border-white/10">
                    {!showCompactDesktop ? (
                        <div className="space-y-3">
                            <div className="min-w-0 px-1">
                                <div className="text-xs font-semibold text-white truncate">
                                    {footerPrimary}
                                </div>
                                <div className="text-[11px] text-emerald-200/70 truncate mt-0.5">
                                    {footerSecondary}
                                </div>
                            </div>

                            {onLogout && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (onCloseMobile) onCloseMobile();
                                        onLogout();
                                    }}
                                    className="flex items-center gap-2 w-full px-1 py-1.5 text-xs font-medium text-emerald-100/80 hover:text-white transition-colors cursor-pointer bg-transparent border-0 text-left"
                                >
                                    <LogOut size={14} className="shrink-0 opacity-80" />
                                    <span>Sign out</span>
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-2">
                            {onLogout && (
                                <button
                                    type="button"
                                    onClick={onLogout}
                                    title="Sign out"
                                    aria-label="Sign out"
                                    className="w-9 h-9 rounded-lg hover:bg-white/10 text-emerald-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer bg-transparent border-0"
                                >
                                    <LogOut size={15} />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </aside>
        </>
    );
}
