import React from 'react';
import {
    GraduationCap,
    BookOpen,
    Clock,
    Layers,
    MapPin,
    Building2,
    Calendar,
} from 'lucide-react';

export default function LandingPage({ onNavigate, currentUser, onLogout }) {
    const goStudentLogin = () => {
        if (currentUser && currentUser.role === 'student') {
            onNavigate('/student/schedule');
        } else {
            onNavigate('/portal/srnhs-student');
        }
    };

    return (
        <div className="min-h-screen bg-white text-slate-900 flex flex-col">
            {/* ── Top Navigation Bar (White) ── */}
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-8 min-w-0">
                        <button
                            type="button"
                            onClick={() => onNavigate('/')}
                            className="text-left bg-transparent border-0 p-0 cursor-pointer shrink-0"
                        >
                            <div className="text-[15px] font-extrabold text-[#022C22] tracking-tight leading-none">
                                SAN ROQUE
                            </div>
                            <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-[0.12em] mt-1">
                                NATIONAL HIGH SCHOOL
                            </div>
                        </button>

                        <span className="hidden md:inline-block text-xs font-medium text-slate-500">
                            Academic scheduling
                        </span>
                    </div>

                    <div className="flex items-center gap-4 sm:gap-6 shrink-0">
                        <a
                            href="#about-system"
                            className="hidden sm:inline-block text-xs font-semibold text-slate-700 hover:text-[#059669] transition-colors no-underline"
                        >
                            About the system
                        </a>

                        {currentUser ? (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        onNavigate(
                                            currentUser.role === 'student'
                                                ? '/student/schedule'
                                                : `/${currentUser.role}/dashboard`
                                        )
                                    }
                                    className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors cursor-pointer border-0"
                                >
                                    Open workspace
                                </button>
                                <button
                                    type="button"
                                    onClick={onLogout}
                                    className="px-3 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer bg-white"
                                >
                                    Sign out
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={goStudentLogin}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors cursor-pointer border-0"
                            >
                                <GraduationCap size={14} />
                                <span>Student portal</span>
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {/* ── Continuous Transparent Emerald Campus Wrapper (Hero + About System) ── */}
            <div className="relative text-white overflow-hidden bg-[#00563F]">
                {/* Full-Bleed Campus Image Spanning Both Sections */}
                <img
                    src="/images/srnhs-campus-bg.jpg"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
                />

                {/* Smooth Translucent Emerald Green Wash (Valid Tailwind v3 Opacities) */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#022C22]/85 via-[#00563F]/75 to-[#059669]/60 pointer-events-none"
                />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-b from-[#022C22]/40 via-[#022C22]/25 to-[#022C22]/85 pointer-events-none"
                />

                {/* ── Hero Section ── */}
                <section className="relative z-10">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8 sm:pt-20 sm:pb-10 lg:pt-24">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                            {/* Left Column: Headline & CTA */}
                            <div className="lg:col-span-7 space-y-5">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-50">
                                    <span>DEPED REGION IX &middot; ZAMBOANGA CITY</span>
                                </div>

                                <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight leading-[1.08] text-white drop-shadow-xs m-0 max-w-xl">
                                    Smarter scheduling for a better school day.
                                </h1>

                                <p className="text-sm sm:text-base text-emerald-50/95 leading-relaxed max-w-lg m-0">
                                    Official academic scheduling platform for San Roque National High School—keeping classes, rooms, and weekly timetables organized across Grades 7–12.
                                </p>

                                {/* Institutional Identity Strip (Non-Button Replacement) */}
                                <div className="pt-3 flex flex-wrap items-center gap-3">
                                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#022C22]/55 backdrop-blur-sm border border-emerald-300/25 text-xs font-semibold text-emerald-50">
                                        <Building2 size={14} className="text-emerald-300 shrink-0" />
                                        <span>School ID 303812</span>
                                    </div>
                                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#022C22]/55 backdrop-blur-sm border border-emerald-300/25 text-xs font-semibold text-emerald-50">
                                        <Calendar size={14} className="text-emerald-300 shrink-0" />
                                        <span>A.Y. 2026–2027</span>
                                    </div>
                                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#022C22]/55 backdrop-blur-sm border border-emerald-300/25 text-xs font-semibold text-emerald-50">
                                        <MapPin size={14} className="text-emerald-300 shrink-0" />
                                        <span>San Roque, Zamboanga City</span>
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Forest-Glass System Highlights Card Blended Into Backdrop */}
                            <div className="lg:col-span-5">
                                <div className="bg-[#022C22]/65 backdrop-blur-md text-white rounded-2xl p-6 shadow-xl border border-emerald-300/20 space-y-4">
                                    <div className="pb-3.5 border-b border-white/15">
                                        <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-emerald-300">
                                            SAN ROQUE NHS SYSTEM
                                        </div>
                                        <div className="text-base font-bold text-white mt-0.5">
                                            Built for conflict-free academic planning
                                        </div>
                                    </div>

                                    <div className="divide-y divide-white/10">
                                        <div className="py-3 flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/25 text-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
                                                <BookOpen size={15} />
                                            </div>
                                            <div>
                                                <div className="text-xs font-bold text-white">
                                                    DepEd MATATAG &amp; Senior High
                                                </div>
                                                <p className="text-[11.5px] text-emerald-100/80 mt-0.5 mb-0 leading-relaxed">
                                                    Supports Junior High (Grades 7–10) and Senior High strands (Grades 11–12).
                                                </p>
                                            </div>
                                        </div>

                                        <div className="py-3 flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/25 text-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
                                                <Layers size={15} />
                                            </div>
                                            <div>
                                                <div className="text-xs font-bold text-white">
                                                    Automatic conflict protection
                                                </div>
                                                <p className="text-[11.5px] text-emerald-100/80 mt-0.5 mb-0 leading-relaxed">
                                                    Prevents overlapping rooms, teachers, and sections before schedules are saved.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="pt-3 flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/25 text-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
                                                <Clock size={15} />
                                            </div>
                                            <div>
                                                <div className="text-xs font-bold text-white">
                                                    Real-time teaching load tracking
                                                </div>
                                                <p className="text-[11.5px] text-emerald-100/80 mt-0.5 mb-0 leading-relaxed">
                                                    Monitors daily class caps and weekly hours with instant sync to portals.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hero Metadata Bar */}
                        <div className="mt-14 pt-5 border-t border-white/20 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-medium text-emerald-50/90">
                            <div>A.Y. 2026–2027</div>
                            <div>Grades 7–12</div>
                            <div>MATATAG &amp; Senior High School</div>
                            <div className="sm:text-right">School ID 303812</div>
                        </div>
                    </div>
                </section>

                {/* ── Built Around The School Day (01 / 02 / 03) — High-Contrast White/Mint Text ── */}
                <section id="about-system" className="relative z-10 py-14 sm:py-20 border-t border-white/15">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                        <div className="lg:col-span-5 space-y-3">
                            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-200">
                                BUILT AROUND THE SCHOOL DAY
                            </div>
                            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-[1.15] m-0 drop-shadow-xs">
                                One school day.
                                <br />
                                Everyone in sync.
                            </h2>
                            <p className="text-sm text-emerald-50/90 leading-relaxed max-w-sm pt-1 m-0">
                                From academic planning to the classroom, keep every schedule connected.
                            </p>
                        </div>

                        <div className="lg:col-span-7 divide-y divide-white/15 border-t border-white/20">
                            {[
                                {
                                    num: '01',
                                    title: 'Plan the week',
                                    desc: 'Organize sections, subjects, rooms, and teaching assignments.',
                                },
                                {
                                    num: '02',
                                    title: 'Check the details',
                                    desc: 'Review overlapping classes, room capacity, and teacher workload.',
                                },
                                {
                                    num: '03',
                                    title: 'Share the school day',
                                    desc: 'Give students and teachers a clear, printable weekly timetable.',
                                },
                            ].map((step) => (
                                <div key={step.num} className="py-6 flex items-start gap-6">
                                    <span className="text-xs font-bold text-emerald-200 tabular-nums pt-0.5 shrink-0">
                                        {step.num}
                                    </span>
                                    <div>
                                        <h3 className="text-base font-bold text-white m-0">
                                            {step.title}
                                        </h3>
                                        <p className="text-sm text-emerald-50/85 mt-1 mb-0">
                                            {step.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            </div>

            {/* ── Institutional Academic Identity Band (No Login Buttons, No Admin/Faculty Info) ── */}
            <section className="bg-[#F2F7F4] border-y border-slate-200/80 py-12 sm:py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                    <div className="md:col-span-4">
                        <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#059669]">
                            OFFICIAL SCHOOL PLATFORM
                        </div>
                        <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-1 m-0">
                            San Roque National High School
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 mb-0 leading-relaxed">
                            Dedicated class timetable and academic scheduling system serving learners from Grade 7 to Grade 12.
                        </p>
                    </div>

                    <div className="md:col-span-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                            <BookOpen size={15} className="text-[#059669] shrink-0" />
                            <span>Academic Programs</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed m-0">
                            Junior High School (Grades 7–10 · DepEd MATATAG Curriculum) and Senior High School (Grades 11–12 · Academic &amp; TVL Strands).
                        </p>
                    </div>

                    <div className="md:col-span-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                            <MapPin size={15} className="text-[#059669] shrink-0" />
                            <span>Campus Identity</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed m-0">
                            San Roque, Zamboanga City &middot; Department of Education Region IX &middot; School ID 303812 &middot; A.Y. 2026–2027.
                        </p>
                    </div>
                </div>
            </section>

            {/* ── Minimal Footer ── */}
            <footer className="bg-white py-6 mt-auto">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-bold text-slate-900">
                            San Roque National High School
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                            Class Scheduling &amp; Teaching Load Management
                        </div>
                    </div>
                    <div className="text-[11px] text-slate-500">
                        San Roque, Zamboanga City &middot; DepEd Region IX
                    </div>
                </div>
            </footer>
        </div>
    );
}
