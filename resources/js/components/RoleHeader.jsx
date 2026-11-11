import React, { useState, useRef, useEffect } from 'react';
import {
    LogOut,
    RefreshCw,
    Globe,
    Menu,
    Settings,
    Moon,
    Sun,
} from 'lucide-react';

// ─── RoleSwitcherPill ──────────────────────────────────────────────────────────
function RoleSwitcherPill({ currentRole, onSwitchRole }) {
    const roles = [
        { role: 'admin', label: 'Admin' },
        { role: 'teacher', label: 'Teacher' },
        { role: 'student', label: 'Student' },
    ];

    return (
        <div className="inline-flex items-center bg-emerald-950/60 border border-emerald-700/70 rounded-xl p-1 gap-0.5">
            {roles.map(({ role, label }) => {
                const isActive = currentRole === role;
                return (
                    <button
                        key={role}
                        type="button"
                        onClick={() => onSwitchRole(role)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            isActive
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-emerald-100/80 hover:text-white hover:bg-emerald-800/50'
                        }`}
                    >
                        {label}
                    </button>
                );
            })}
        </div>
    );
}

// ─── Main RoleHeader ─────────────────────────────────────────────────────────
export default function RoleHeader({
    currentUser,
    onSwitchRole,
    onRefresh,
    isRefreshing,
    onLogout,
    onNavigateLanding,
    onToggleMobileSidebar,
    isDarkMode = false,
    onToggleDarkMode,
}) {
    const role = currentUser?.role || 'admin';
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <header className="topbar">
            {/* Left: Mobile Menu Button + School Title */}
            <div className="flex items-center gap-3 min-w-0">
                {onToggleMobileSidebar && (
                    <button
                        onClick={onToggleMobileSidebar}
                        aria-label="Toggle navigation menu"
                        className="mobile-menu-btn p-2 rounded-lg text-emerald-100 hover:bg-emerald-800/80 transition-colors cursor-pointer"
                    >
                        <Menu size={20} />
                    </button>
                )}

                <div className="truncate">
                    <div className="text-sm font-bold text-white tracking-tight truncate">
                        San Roque National High School
                    </div>
                    <div className="text-[11px] text-emerald-200/85 font-medium hidden sm:block">
                        Automated Teacher Scheduling System &bull; S.Y. 2026–2027
                    </div>
                </div>
            </div>

            {/* Right: Role Switcher + Dark Mode + Sync + Settings Menu */}
            <div className="flex items-center gap-2 shrink-0">
                {onSwitchRole && (
                    <RoleSwitcherPill
                        currentRole={role}
                        onSwitchRole={onSwitchRole}
                    />
                )}

                {onToggleDarkMode && (
                    <button
                        type="button"
                        onClick={onToggleDarkMode}
                        title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
                        aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
                        className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-white border border-emerald-700/60 transition-all cursor-pointer"
                    >
                        {isDarkMode ? (
                            <Sun size={15} className="text-amber-300" strokeWidth={2.2} />
                        ) : (
                            <Moon size={15} className="text-emerald-100" strokeWidth={2.2} />
                        )}
                    </button>
                )}

                {onRefresh && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        title="Refresh live data"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8 rounded-lg text-xs font-semibold text-white bg-emerald-900/70 hover:bg-emerald-800 border border-emerald-700/60 transition-colors cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw
                            size={13}
                            className={isRefreshing ? 'animate-spin' : ''}
                        />
                        <span className="hidden sm:inline">Sync</span>
                    </button>
                )}

                {/* Settings Dropdown */}
                <div ref={menuRef} className="relative">
                    <button
                        type="button"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        title="Account & Portal Options"
                        className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-white border border-emerald-700/60 transition-colors cursor-pointer"
                    >
                        <Settings size={15} />
                    </button>

                    {menuOpen && (
                        <div className="absolute right-0 top-[calc(100%+6px)] w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-50">
                            {currentUser && (
                                <div className="px-3 py-2 border-b border-slate-100 mb-1">
                                    <div className="text-xs font-bold text-slate-900 truncate">
                                        {currentUser.name}
                                    </div>
                                    <div className="text-[11px] font-medium text-slate-500 capitalize">
                                        {currentUser.role} Portal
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
                                    className="flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer text-left transition-colors"
                                >
                                    <Globe size={14} className="text-slate-400" />
                                    <span>Public Landing Page</span>
                                </button>
                            )}

                            {onLogout && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onLogout();
                                    }}
                                    className="flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer text-left transition-colors"
                                >
                                    <LogOut size={14} />
                                    <span>Sign Out</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
