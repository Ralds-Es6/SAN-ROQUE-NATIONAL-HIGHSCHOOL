import React, { useState, useMemo, useEffect } from 'react';
import {
    Users,
    Search,
    Plus,
    Edit,
    Mail,
    Award,
    Clock,
    CheckCircle2,
    AlertTriangle,
    X,
    BookOpen,
    ShieldCheck,
    ArrowLeft,
    CalendarCheck,
    Layers,
    Key,
    Copy,
    Check,
    RefreshCw,
    ArrowRightLeft,
    History,
    SlidersHorizontal,
    Lock,
    Unlock,
    Sparkles,
    Building2,
    GraduationCap,
    ChevronRight,
    FileCheck2,
    Eye,
    EyeOff,
    Trash2,
    MoreHorizontal,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import DynamicKanbanTimetable, { subjectAppliesToGrade } from '../../components/schedules/DynamicKanbanTimetable';
import WeeklyTimetableGrid from '../../components/schedules/WeeklyTimetableGrid';
import AddTeacherWizard from '../../components/teachers/AddTeacherWizard';
import ManageTeacherWorkspace from '../../components/teachers/ManageTeacherWorkspace';
import StandardModal from '../../components/modals/StandardModal';
import Pagination from '../../components/ui/Pagination';
import { notify } from '../../components/notifications/notify';

const TEACHER_PAGE_SIZE = 10;

function getSubjectGrades(subj) {
    if (Array.isArray(subj?.grade_levels) && subj.grade_levels.length > 0) {
        return subj.grade_levels.map(Number);
    }
    return subj?.grade_level ? [Number(subj.grade_level)] : [];
}

function subjectAppliesToDepts(subj, depts = []) {
    const grades = getSubjectGrades(subj);
    return grades.some((gl) => {
        if (gl >= 7 && gl <= 10 && depts.includes('JHS')) return true;
        if (gl >= 11 && gl <= 12 && depts.includes('SHS')) return true;
        return false;
    });
}

function formatSubjectGradesShort(subj) {
    const grades = getSubjectGrades(subj).sort((a, b) => a - b);
    if (grades.length === 0) return '—';
    if (grades.length === 4 && grades[0] === 7 && grades[3] === 10) return 'G7–10';
    if (grades.length === 2 && grades[0] === 11 && grades[1] === 12) return 'G11–12';
    return grades.map((g) => `G${g}`).join(', ');
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export const DEPED_POSITIONS = [
    'Teacher I',
    'Teacher II',
    'Teacher III',
    'Master Teacher I',
    'Master Teacher II',
    'Head Teacher I',
    'Head Teacher II',
    'Head Teacher III',
    'Special Education Teacher',
    'Faculty Member',
];

const SPECIALIZATIONS = [
    'Mathematics',
    'Science',
    'English',
    'Filipino',
    'Araling Panlipunan',
    'MAPEH',
    'TLE / TVL',
    'Edukasyon sa Pagpapakatao (EsP)',
    'STEM Specialized',
    'ABM Specialized',
    'HUMSS Specialized',
];

const DEFAULT_PERMISSIONS = {
    is_adviser_eligible: true,
    is_department_head: false,
    can_view_department_schedules: true,
};

const getTeacherDepartments = (teacher) => {
    if (Array.isArray(teacher?.departments) && teacher.departments.length > 0) {
        return teacher.departments.map((d) => String(d).toUpperCase());
    }
    if (teacher?.department) {
        return [String(teacher.department).toUpperCase()];
    }
    const gl = Number(teacher?.assigned_grade_level || 0);
    if (gl >= 11) return ['SHS'];
    return ['JHS'];
};

const getTeacherPermissions = (teacher) => ({
    ...DEFAULT_PERMISSIONS,
    ...(teacher?.permissions || {}),
});

const getDailyClassCounts = (teacherId, allSchedules = []) => {
    const counts = { Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0 };
    (allSchedules || []).forEach((s) => {
        if (Number(s.teacher_id) === Number(teacherId) && counts[s.day_of_week] !== undefined) {
            counts[s.day_of_week] += 1;
        }
    });
    return counts;
};

const getDailyTeachingHours = (teacherId, allSchedules = []) => {
    const hours = { Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0 };
    (allSchedules || []).forEach((s) => {
        if (Number(s.teacher_id) !== Number(teacherId) || hours[s.day_of_week] === undefined) return;
        const startParts = String(s.start_time || '').trim().slice(0, 5).split(':').map(Number);
        const endParts = String(s.end_time || '').trim().slice(0, 5).split(':').map(Number);
        if (startParts.length >= 2 && endParts.length >= 2) {
            const startMins = startParts[0] * 60 + startParts[1];
            const endMins = endParts[0] * 60 + endParts[1];
            if (endMins > startMins) {
                hours[s.day_of_week] = Math.round((hours[s.day_of_week] + (endMins - startMins) / 60) * 100) / 100;
            }
        }
    });
    return hours;
};

export default function TeacherManagement({
    teachers = [],
    classes = [],
    subjects = [],
    schedules = [],
    loading = false,
    isSubAdmin = false,
    initialView = 'directory',
    onSaveTeacher,
    onDeleteTeacher,
    onRefresh,
}) {
    // Top-level mode: 'directory' (cards + timetable) | 'rbac' (RBAC matrix) | 'logs' (audit trail)
    const [viewMode, setViewMode] = useState(initialView === 'rbac' ? 'rbac' : 'directory');
    useEffect(() => {
        setViewMode(initialView === 'rbac' ? 'rbac' : 'directory');
        if (initialView === 'rbac') {
            setWorkspaceTab('allocations');
        }
    }, [initialView]);

    // Selected Teacher for Dedicated Workspace
    const [selectedTeacherId, setSelectedTeacherId] = useState(null);
    const [workspaceTab, setWorkspaceTab] = useState('allocations'); // 'allocations' | 'schedule' | 'rbac' | 'logs'
    const [allocSearch, setAllocSearch] = useState('');
    const [allocGradeFilter, setAllocGradeFilter] = useState('ALL');

    // Filters & Pagination (max 10 per page)
    const [searchQuery, setSearchQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('ALL'); // 'ALL' | 'JHS' | 'SHS' | 'DUAL'
    const [gradeFilter, setGradeFilter] = useState('ALL'); // 'ALL' | 7..12
    const [teacherPage, setTeacherPage] = useState(1);
    const [auditPage, setAuditPage] = useState(1);

    // Clipboard feedback
    const [copiedKey, setCopiedKey] = useState(null);

    // Create / Edit Modal & 4-Step Add Wizard state
    const [isAddWizardOpen, setIsAddWizardOpen] = useState(false);
    const [showTeacherFilters, setShowTeacherFilters] = useState(false);
    const [openTeacherMenuId, setOpenTeacherMenuId] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTeacher, setEditingTeacher] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [subjectSearch, setSubjectSearch] = useState('');

    const [formData, setFormData] = useState({
        employee_id: '',
        name: '',
        email: '',
        password: 'password123',
        position: 'Teacher I',
        specialization: 'Mathematics',
        department: 'JHS',
        departments: ['JHS'],
        assigned_grade_level: 7,
        qualified_subject_ids: [],
        permissions: { ...DEFAULT_PERMISSIONS },
        max_weekly_hours: 30,
        max_classes_per_day: 9,
        status: 'active',
        is_dual_department: false,
    });

    // Workspace inline RBAC editor state
    const [workspaceRbacForm, setWorkspaceRbacForm] = useState(null);
    const [savingWorkspaceRbac, setSavingWorkspaceRbac] = useState(false);
    const [workspaceSavedBanner, setWorkspaceSavedBanner] = useState('');

    // Active teacher object
    const activeTeacher = useMemo(() => {
        if (!selectedTeacherId) return null;
        return teachers.find((t) => Number(t.id) === Number(selectedTeacherId)) || null;
    }, [teachers, selectedTeacherId]);

    // Sync workspace RBAC form whenever activeTeacher changes
    useEffect(() => {
        if (!activeTeacher) {
            setWorkspaceRbacForm(null);
            return;
        }
        const depts = getTeacherDepartments(activeTeacher);
        const primaryDept = activeTeacher.department || depts[0] || 'JHS';
        setWorkspaceRbacForm({
            department: primaryDept,
            departments: depts,
            is_dual_department: depts.includes('JHS') && depts.includes('SHS'),
            assigned_grade_level:
                Number(activeTeacher.assigned_grade_level) || (primaryDept === 'SHS' ? 11 : 7),
            qualified_subject_ids: Array.isArray(activeTeacher.qualified_subject_ids)
                ? activeTeacher.qualified_subject_ids.map((id) => Number(id))
                : [],
            permissions: getTeacherPermissions(activeTeacher),
            max_classes_per_day: Number(activeTeacher.max_classes_per_day || 9),
            max_weekly_hours: Number(activeTeacher.max_weekly_hours || 30),
        });
    }, [activeTeacher]);

    const handleCopy = (text, key) => {
        if (!text) return;
        navigator.clipboard?.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1800);
    };

    // Filtered teachers for directory / RBAC matrix
    const filteredTeachers = useMemo(() => {
        return teachers.filter((t) => {
            const depts = getTeacherDepartments(t);
            const isDual = depts.includes('JHS') && depts.includes('SHS');

            if (departmentFilter === 'JHS' && !depts.includes('JHS')) return false;
            if (departmentFilter === 'SHS' && !depts.includes('SHS')) return false;
            if (departmentFilter === 'DUAL' && !isDual) return false;

            if (gradeFilter !== 'ALL') {
                const gl = Number(gradeFilter);
                const tGrade = Number(t.assigned_grade_level || 0);
                // Match if primary grade matches OR teacher has qualified subjects in that grade
                const hasSubjectInGrade = (t.qualified_subject_ids || []).some((sid) => {
                    const subj = subjects.find((s) => Number(s.id) === Number(sid));
                    return subj ? subjectAppliesToGrade(subj, gl) : false;
                });
                if (tGrade !== gl && !hasSubjectInGrade) return false;
            }

            if (searchQuery.trim() !== '') {
                const q = searchQuery.toLowerCase();
                const matchName = (t.name || '').toLowerCase().includes(q);
                const matchId = (t.employee_id || '').toLowerCase().includes(q);
                const matchUuid = (t.uuid || '').toLowerCase().includes(q);
                const matchSpec = (t.specialization || '').toLowerCase().includes(q);
                const matchEmail = (t.email || '').toLowerCase().includes(q);
                return matchName || matchId || matchUuid || matchSpec || matchEmail;
            }

            return true;
        });
    }, [teachers, departmentFilter, gradeFilter, searchQuery, subjects]);

    // Aggregate KPI stats
    const paginatedTeachers = useMemo(() => {
        const start = (teacherPage - 1) * TEACHER_PAGE_SIZE;
        return filteredTeachers.slice(start, start + TEACHER_PAGE_SIZE);
    }, [filteredTeachers, teacherPage]);

    useEffect(() => {
        setTeacherPage(1);
    }, [searchQuery, departmentFilter, gradeFilter, viewMode]);

    const kpiStats = useMemo(() => {
        let jhsCount = 0;
        let shsCount = 0;
        let dualCount = 0;
        let totalScheduledClasses = 0;

        teachers.forEach((t) => {
            const depts = getTeacherDepartments(t);
            if (depts.includes('JHS')) jhsCount += 1;
            if (depts.includes('SHS')) shsCount += 1;
            if (depts.includes('JHS') && depts.includes('SHS')) dualCount += 1;
            const tScheds = schedules.filter((s) => Number(s.teacher_id) === Number(t.id));
            totalScheduledClasses += tScheds.length;
        });

        return {
            total: teachers.length,
            jhsCount,
            shsCount,
            dualCount,
            totalScheduledClasses,
        };
    }, [teachers, schedules]);

    // Aggregate global audit logs across all teachers
    const globalAuditLogs = useMemo(() => {
        const list = [];
        teachers.forEach((t) => {
            (t.rbac_logs || []).forEach((log) => {
                list.push({
                    ...log,
                    teacher_name: t.name,
                    teacher_employee_id: t.employee_id,
                    teacher_department: t.department,
                });
            });
        });
        return list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }, [teachers]);

    // Subjects allowed by current modal form's selected department(s)
    const modalAllowedSubjects = useMemo(() => {
        const depts = formData.is_dual_department
            ? ['JHS', 'SHS']
            : [formData.department || 'JHS'];

        return subjects
            .filter((s) => subjectAppliesToDepts(s, depts))
            .filter((s) => {
                if (!subjectSearch.trim()) return true;
                const q = subjectSearch.toLowerCase();
                return (
                    (s.name || '').toLowerCase().includes(q) ||
                    (s.code || '').toLowerCase().includes(q) ||
                    (s.curriculum_version || '').toLowerCase().includes(q) ||
                    getSubjectGrades(s).some((g) => `grade ${g}`.includes(q))
                );
            })
            .sort((a, b) => Number(a.grade_level) - Number(b.grade_level) || a.name.localeCompare(b.name));
    }, [subjects, formData.department, formData.is_dual_department, formData.qualified_subject_ids, subjectSearch]);

    // Open Modal for Create
    const handleOpenCreate = () => {
        const defaultGrade = 7;
        // Pre-select Mathematics Grade 7 subject if available
        const defaultSubjIds = subjects
            .filter(
                (s) =>
                    subjectAppliesToGrade(s, defaultGrade) &&
                    (s.name || '').toLowerCase().includes('math')
            )
            .map((s) => Number(s.id));

        setEditingTeacher(null);
        setFormError('');
        setSubjectSearch('');
        setFormData({
            employee_id: '',
            name: '',
            email: '',
            password: 'password123',
            position: 'Teacher I',
            specialization: 'Mathematics',
            department: 'JHS',
            departments: ['JHS'],
            assigned_grade_level: defaultGrade,
            qualified_subject_ids: defaultSubjIds,
            permissions: { ...DEFAULT_PERMISSIONS },
            max_weekly_hours: 30,
            max_classes_per_day: 9,
            status: 'active',
            is_dual_department: false,
        });
        setIsModalOpen(true);
    };

    const handleDeleteTeacherAccount = async (teacher) => {
        if (!teacher) return;
        const confirmed = window.confirm(
            `Delete teacher account for "${teacher.name}"?\n\nThis will remove the teacher record and associated portal account.`
        );
        if (!confirmed) return;

        try {
            if (onDeleteTeacher) {
                await onDeleteTeacher(teacher);
            } else {
                await srnhsApi.deleteTeacher(teacher.id);
                notify.success('Teacher Deleted', `${teacher.name} has been removed.`);
                if (onRefresh) await onRefresh();
            }
            if (Number(selectedTeacherId) === Number(teacher.id)) {
                setSelectedTeacherId(null);
            }
            if (editingTeacher && Number(editingTeacher.id) === Number(teacher.id)) {
                setIsModalOpen(false);
            }
        } catch (err) {
            notify.error(
                'Delete Failed',
                err?.response?.data?.message || err?.message || 'Unable to delete teacher account.'
            );
        }
    };

    // Open full-page Manage Teacher Workspace (matches Add Teacher UI/UX)
    const handleOpenEdit = (teacher) => {
        if (!teacher) return;
        setSelectedTeacherId(teacher.id);
        setWorkspaceTab('account');
    };

    const handleDepartmentSwitchInForm = (newDept, isDual = formData.is_dual_department) => {
        const nextDepts = isDual ? ['JHS', 'SHS'] : [newDept];
        const nextGrade =
            newDept === 'SHS'
                ? formData.assigned_grade_level >= 11
                    ? formData.assigned_grade_level
                    : 11
                : formData.assigned_grade_level >= 7 && formData.assigned_grade_level <= 10
                  ? formData.assigned_grade_level
                  : 7;

        // Filter out qualified subjects that don't belong to the allowed departments
        const filteredQualified = (formData.qualified_subject_ids || []).filter((sid) => {
            const subj = subjects.find((s) => Number(s.id) === Number(sid));
            return subj ? subjectAppliesToDepts(subj, nextDepts) : false;
        });

        setFormData((prev) => ({
            ...prev,
            department: newDept,
            departments: nextDepts,
            is_dual_department: isDual,
            assigned_grade_level: nextGrade,
            qualified_subject_ids: filteredQualified,
        }));
    };

    const toggleFormSubject = (subjectId) => {
        const idNum = Number(subjectId);
        setFormData((prev) => {
            const exists = prev.qualified_subject_ids.includes(idNum);
            return {
                ...prev,
                qualified_subject_ids: exists
                    ? prev.qualified_subject_ids.filter((id) => id !== idNum)
                    : [...prev.qualified_subject_ids, idNum],
            };
        });
    };

    const selectAllSubjectsByGrade = (gradeLevel) => {
        const gradeSubjIds = modalAllowedSubjects
            .filter((s) => subjectAppliesToGrade(s, gradeLevel))
            .map((s) => Number(s.id));

        setFormData((prev) => {
            const allSelected = gradeSubjIds.every((id) => prev.qualified_subject_ids.includes(id));
            if (allSelected) {
                return {
                    ...prev,
                    qualified_subject_ids: prev.qualified_subject_ids.filter(
                        (id) => !gradeSubjIds.includes(id)
                    ),
                };
            }
            const merged = Array.from(new Set([...prev.qualified_subject_ids, ...gradeSubjIds]));
            return {
                ...prev,
                qualified_subject_ids: merged,
            };
        });
    };

    const handleSubmitModal = async (e) => {
        e.preventDefault();
        setFormError('');
        setSaving(true);

        try {
            const depts = formData.is_dual_department
                ? ['JHS', 'SHS']
                : [formData.department];

            const payload = {
                name: formData.name.trim(),
                email: formData.email.trim(),
                position: formData.position || 'Teacher I',
                specialization: formData.specialization,
                department: formData.department,
                departments: depts,
                assigned_grade_level: Number(formData.assigned_grade_level),
                qualified_subject_ids: formData.qualified_subject_ids.map((id) => Number(id)),
                permissions: formData.permissions,
                max_weekly_hours: Number(formData.max_weekly_hours || 30),
                max_classes_per_day: Math.min(9, Math.max(1, Number(formData.max_classes_per_day || 9))),
                status: formData.status,
            };

            if (!editingTeacher && formData.employee_id.trim()) {
                payload.employee_id = formData.employee_id.trim();
            }

            if (formData.password && formData.password.trim() !== '') {
                payload.password = formData.password.trim();
            }

            await onSaveTeacher(payload, editingTeacher?.id);
            if (onRefresh) await onRefresh();
            setIsModalOpen(false);
        } catch (err) {
            setFormError(
                err?.response?.data?.message ||
                    err?.message ||
                    'Failed to save teacher details.'
            );
        } finally {
            setSaving(false);
        }
    };

    // Save inline settings inside Teacher Workspace
    const handleSaveWorkspaceRbac = async () => {
        if (!activeTeacher || !workspaceRbacForm) return;
        setSavingWorkspaceRbac(true);
        setWorkspaceSavedBanner('');

        try {
            const depts = workspaceRbacForm.is_dual_department
                ? ['JHS', 'SHS']
                : [workspaceRbacForm.department];

            await onSaveTeacher(
                {
                    employee_id: activeTeacher.employee_id,
                    name: activeTeacher.name,
                    email: activeTeacher.email,
                    position: activeTeacher.position || 'Teacher I',
                    specialization: activeTeacher.specialization,
                    department: workspaceRbacForm.department,
                    departments: depts,
                    assigned_grade_level: Number(workspaceRbacForm.assigned_grade_level),
                    qualified_subject_ids: workspaceRbacForm.qualified_subject_ids,
                    permissions: workspaceRbacForm.permissions,
                    max_classes_per_day: Number(workspaceRbacForm.max_classes_per_day || 9),
                    max_weekly_hours: Number(workspaceRbacForm.max_weekly_hours || 30),
                    status: activeTeacher.status || 'active',
                },
                activeTeacher.id
            );

            if (onRefresh) await onRefresh();
            setWorkspaceSavedBanner(
                'Teacher department, subjects, and roles saved.'
            );
            setTimeout(() => setWorkspaceSavedBanner(''), 4000);
        } catch (err) {
            notify.error(
                'Update Failed',
                err?.response?.data?.message ||
                    err?.message ||
                    'Failed to update teacher settings.'
            );
        } finally {
            setSavingWorkspaceRbac(false);
        }
    };

    /* =========================================================================
       MANAGE TEACHER WORKSPACE (EXACT SAME LEFT-RAIL FLOW AS ADD TEACHER)
       ========================================================================= */
    if (activeTeacher) {
        return (
            <ManageTeacherWorkspace
                teacher={activeTeacher}
                subjects={subjects}
                schedules={schedules}
                initialSection={workspaceTab}
                onBack={() => setSelectedTeacherId(null)}
                onSave={async (payload, id) => {
                    await onSaveTeacher(payload, id);
                }}
                onDelete={async (teacherObj) => {
                    await handleDeleteTeacherAccount(teacherObj);
                    setSelectedTeacherId(null);
                }}
            />
        );
    }

    /* =========================================================================
       DEDICATED TEACHER WORKSPACE (TIMETABLE BUILDER + RBAC + AUDIT TRAIL)
       ========================================================================= */
    if (false && activeTeacher) {
        const depts = getTeacherDepartments(activeTeacher);
        const isDual = depts.includes('JHS') && depts.includes('SHS');
        const perms = getTeacherPermissions(activeTeacher);
        const teacherSchedules = schedules.filter(
            (s) => Number(s.teacher_id) === Number(activeTeacher.id)
        );
        const dailyCounts = getDailyClassCounts(activeTeacher.id, schedules);
        const peakDaily = Math.max(0, ...Object.values(dailyCounts));
        const dailyCap = Number(activeTeacher.max_classes_per_day || 9);

        const qualifiedSubjectsObjects = (activeTeacher.qualified_subject_ids || [])
            .map((sid) => subjects.find((s) => Number(s.id) === Number(sid)))
            .filter(Boolean);

        const allDeptWorkspaceSubjects = subjects
            .filter((s) => {
                if (!workspaceRbacForm) return true;
                const targetDepts = workspaceRbacForm.is_dual_department
                    ? ['JHS', 'SHS']
                    : [workspaceRbacForm.department];
                return subjectAppliesToDepts(s, targetDepts);
            })
            .sort((a, b) => Number(a.grade_level) - Number(b.grade_level) || a.name.localeCompare(b.name));

        const allowedWorkspaceSubjects = allDeptWorkspaceSubjects.filter((s) => {
            if (allocGradeFilter !== 'ALL' && !subjectAppliesToGrade(s, allocGradeFilter)) {
                return false;
            }
            if (!allocSearch.trim()) return true;
            const q = allocSearch.toLowerCase();
            return (
                (s.name || '').toLowerCase().includes(q) ||
                (s.code || '').toLowerCase().includes(q) ||
                (s.curriculum_version || '').toLowerCase().includes(q) ||
                getSubjectGrades(s).some((g) => `grade ${g}`.includes(q))
            );
        });

        const handleSelectAllFiltered = () => {
            const idsToAdd = allowedWorkspaceSubjects.map((s) => Number(s.id));
            setWorkspaceRbacForm((prev) => ({
                ...prev,
                qualified_subject_ids: Array.from(
                    new Set([...(prev?.qualified_subject_ids || []), ...idsToAdd])
                ),
            }));
        };

        const handleDeselectAllFiltered = () => {
            const idsToRemove = new Set(allowedWorkspaceSubjects.map((s) => Number(s.id)));
            setWorkspaceRbacForm((prev) => ({
                ...prev,
                qualified_subject_ids: (prev?.qualified_subject_ids || []).filter(
                    (id) => !idsToRemove.has(id)
                ),
            }));
        };

        return (
            <div className="space-y-5">
                {/* Clean Figma Breadcrumb + Back Link + Header */}
                <div>
                    <div className="text-xs text-slate-400 font-medium mb-2">
                        <span>Admin portal</span>
                        <span className="mx-1.5">/</span>
                        <button
                            type="button"
                            onClick={() => setSelectedTeacherId(null)}
                            className="hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer text-slate-400"
                        >
                            Teachers
                        </button>
                        <span className="mx-1.5">/</span>
                        <span className="text-slate-600">{activeTeacher.name}</span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setSelectedTeacherId(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 p-0 cursor-pointer mb-2"
                    >
                        <ArrowLeft size={13} />
                        <span>All teachers</span>
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                {activeTeacher.name}
                            </h1>
                            <div className="text-xs text-slate-500 mt-1.5">
                                {activeTeacher.position || 'Teacher I'} &middot;{' '}
                                {activeTeacher.specialization || 'General Education'} &middot; Grade{' '}
                                {activeTeacher.assigned_grade_level || (depts.includes('SHS') ? 11 : 7)}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                                <span>{activeTeacher.email}</span>
                                <button
                                    type="button"
                                    onClick={() => handleCopy(activeTeacher.email, `ws-email-${activeTeacher.id}`)}
                                    className="text-slate-400 hover:text-[#059669] bg-transparent border-0 p-0 cursor-pointer"
                                    title="Copy email"
                                >
                                    {copiedKey === `ws-email-${activeTeacher.id}` ? <Check size={12} /> : <Copy size={12} />}
                                </button>
                                <span>&middot;</span>
                                <span className="font-mono text-[11px] text-slate-400">
                                    ID: {activeTeacher.employee_id || activeTeacher.uuid}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
                            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                {isDual ? 'Dual department' : depts.includes('SHS') ? 'Senior high' : 'Junior high'}
                            </span>
                            <button
                                type="button"
                                onClick={() => handleOpenEdit(activeTeacher)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                            >
                                <Edit size={13} className="text-slate-500" />
                                <span>Edit profile</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Unified 4-Metric Horizontal Strip (Matches Figma) */}
                <div className="bg-white border border-slate-200/90 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                    <div className="p-4 sm:p-5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            DEPARTMENT
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-1">
                            {isDual ? 'Dual (Grades 7–12)' : depts.includes('SHS') ? 'Senior high (11–12)' : 'Junior high (7–10)'}
                        </div>
                    </div>

                    <div className="p-4 sm:p-5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            ASSIGNED SUBJECTS
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                            {qualifiedSubjectsObjects.length} subject{qualifiedSubjectsObjects.length === 1 ? '' : 's'}
                        </div>
                    </div>

                    <div className="p-4 sm:p-5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            DAILY CLASS CAP
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                            {peakDaily} / {dailyCap} peak/day
                        </div>
                    </div>

                    <div className="p-4 sm:p-5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            WEEKLY SCHEDULE
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                            {teacherSchedules.length} period{teacherSchedules.length === 1 ? '' : 's'}
                        </div>
                    </div>
                </div>

                {/* Clean Underline Workspace Tabs (Matches Class Workspace Figma) */}
                <div className="border-b border-slate-200/90 flex items-center gap-6 overflow-x-auto">
                    {[
                        {
                            id: 'allocations',
                            label: `Subjects (${workspaceRbacForm?.qualified_subject_ids?.length || 0})`,
                        },
                        {
                            id: 'schedule',
                            label: `Timetable (${teacherSchedules.length})`,
                        },
                        {
                            id: 'rbac',
                            label: 'Department & roles',
                        },
                        {
                            id: 'logs',
                            label: `History (${(activeTeacher.rbac_logs || []).length})`,
                        },
                    ].map(({ id, label }) => {
                        const isActive = workspaceTab === id;
                        return (
                            <button
                                key={id}
                                type="button"
                                onClick={() => setWorkspaceTab(id)}
                                className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-x-0 border-t-0 whitespace-nowrap ${
                                    isActive
                                        ? 'border-[#059669] text-[#059669]'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {label}
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: DEDICATED SUBJECT ALLOCATIONS */}
                {workspaceTab === 'allocations' && workspaceRbacForm && (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-5">
                        {workspaceSavedBanner && (
                            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5">
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                <span>{workspaceSavedBanner}</span>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-extrabold text-slate-900 m-0">
                                        Authorized Subject Allocations
                                    </h3>
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        {workspaceRbacForm.qualified_subject_ids.length} of {allDeptWorkspaceSubjects.length} Designated
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed">
                                    Designate and authorize the specific subjects <strong>{activeTeacher.name}</strong> is certified to teach. When building schedules in <strong>Class Sections &amp; Schedules</strong>, only allocated subjects will be available for this teacher.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleSaveWorkspaceRbac}
                                disabled={savingWorkspaceRbac}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer border-0 shrink-0"
                            >
                                <Check size={15} />
                                <span>
                                    {savingWorkspaceRbac
                                        ? 'Saving Allocations...'
                                        : 'Save Subject Allocations'}
                                </span>
                            </button>
                        </div>

                        {/* Search, Grade Level Filters & Bulk Actions */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80">
                            <div className="flex flex-wrap items-center gap-2.5 flex-1">
                                {/* Search */}
                                <div className="relative w-full sm:w-auto sm:min-w-[200px] flex-1 sm:max-w-xs">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search subject name or code..."
                                        value={allocSearch}
                                        onChange={(e) => setAllocSearch(e.target.value)}
                                        className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-600"
                                    />
                                </div>

                                {/* Grade Level Pills */}
                                <div className="flex items-center gap-1 flex-wrap">
                                    {['ALL', ...(workspaceRbacForm.is_dual_department ? [7, 8, 9, 10, 11, 12] : workspaceRbacForm.department === 'SHS' ? [11, 12] : [7, 8, 9, 10])].map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => setAllocGradeFilter(String(g))}
                                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                                allocGradeFilter === String(g)
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {g === 'ALL' ? 'All Grades' : `Grade ${g}`}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Quick Select Actions */}
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={handleSelectAllFiltered}
                                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white text-emerald-700 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
                                >
                                    Select All Filtered
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDeselectAllFiltered}
                                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                                >
                                    Clear Selection
                                </button>
                            </div>
                        </div>

                        {/* Subject Cards Grid */}
                        {allowedWorkspaceSubjects.length === 0 ? (
                            <div className="py-12 text-center text-slate-400 text-xs font-bold">
                                No subjects found matching your filter criteria.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {allowedWorkspaceSubjects.map((subj) => {
                                    const isChecked = workspaceRbacForm.qualified_subject_ids.includes(
                                        Number(subj.id)
                                    );
                                    return (
                                        <label
                                            key={subj.id}
                                            className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border text-xs cursor-pointer transition-all ${
                                                isChecked
                                                    ? 'bg-emerald-50/50 border-emerald-400 text-slate-900 shadow-2xs'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50/60'
                                            }`}
                                        >
                                            <div className="flex items-start gap-3 min-w-0">
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => {
                                                        const sid = Number(subj.id);
                                                        setWorkspaceRbacForm((prev) => ({
                                                            ...prev,
                                                            qualified_subject_ids:
                                                                prev.qualified_subject_ids.includes(sid)
                                                                    ? prev.qualified_subject_ids.filter((id) => id !== sid)
                                                                    : [...prev.qualified_subject_ids, sid],
                                                        }));
                                                    }}
                                                    className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
                                                />
                                                <div className="truncate">
                                                    <div className="truncate font-bold text-slate-900 leading-snug">
                                                        {subj.name}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                                        {subj.code} &bull; {subj.curriculum_version || 'DepEd'}
                                                    </div>
                                                </div>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                                    Number(subj.grade_level) >= 11
                                                        ? 'bg-teal-100 text-teal-800'
                                                        : 'bg-emerald-100 text-emerald-700'
                                                }`}
                                            >
                                                {formatSubjectGradesShort(subj)}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                            <span className="text-xs font-semibold text-slate-500">
                                {workspaceRbacForm.qualified_subject_ids.length} of {allDeptWorkspaceSubjects.length} subjects authorized
                            </span>
                            <button
                                type="button"
                                onClick={handleSaveWorkspaceRbac}
                                disabled={savingWorkspaceRbac}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer border-0"
                            >
                                <Check size={15} />
                                <span>{savingWorkspaceRbac ? 'Saving...' : 'Save Subject Allocations'}</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* TAB 2: CLEAN WEEKLY TIMETABLE (MATCHES FIGMA) */}
                {workspaceTab === 'schedule' && (
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Weekly timetable
                                    </h2>
                                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                        Read-only
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                    Live-synced from Classes &amp; sections &middot; {teacherSchedules.length} assigned period{teacherSchedules.length === 1 ? '' : 's'}
                                </p>
                            </div>
                        </div>

                        <WeeklyTimetableGrid
                            schedules={teacherSchedules}
                            perspective="teacher"
                            emptyTitle="No classes scheduled yet"
                            emptyDescription={`Assign ${activeTeacher.name} to periods inside Classes & sections to populate this weekly timetable.`}
                        />
                    </div>
                )}

                {/* TAB 3: DEPARTMENT TRANSFER & ROLE SETTINGS */}
                {workspaceTab === 'rbac' && workspaceRbacForm && (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-6">
                        {workspaceSavedBanner && (
                            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5">
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                <span>{workspaceSavedBanner}</span>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900 m-0">
                                    Department Assignment &amp; Workload Caps
                                </h3>
                                <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed">
                                    Transfer <strong>{activeTeacher.name}</strong> between departments, set DepEd teaching limits, or adjust system access permissions.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleSaveWorkspaceRbac}
                                disabled={savingWorkspaceRbac}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer border-0 shrink-0"
                            >
                                <Check size={15} />
                                <span>
                                    {savingWorkspaceRbac
                                        ? 'Saving Settings...'
                                        : 'Save Department & Role Configuration'}
                                </span>
                            </button>
                        </div>

                        {/* Section 1: Department Assignment & Transfer */}
                        <div>
                            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                Department Assignment
                            </h4>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                <div
                                    onClick={() =>
                                        setWorkspaceRbacForm((prev) => ({
                                            ...prev,
                                            department: 'JHS',
                                            departments: ['JHS'],
                                            is_dual_department: false,
                                            assigned_grade_level:
                                                prev.assigned_grade_level >= 7 &&
                                                prev.assigned_grade_level <= 10
                                                    ? prev.assigned_grade_level
                                                    : 7,
                                        }))
                                    }
                                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                                        workspaceRbacForm.department === 'JHS' &&
                                        !workspaceRbacForm.is_dual_department
                                            ? 'border-emerald-600 bg-emerald-50/40'
                                            : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                                            JHS DEPARTMENT
                                        </span>
                                        {workspaceRbacForm.department === 'JHS' &&
                                            !workspaceRbacForm.is_dual_department && (
                                                <CheckCircle2 size={16} className="text-emerald-600" />
                                            )}
                                    </div>
                                    <div className="text-sm font-extrabold text-slate-900">
                                        Junior High School Only
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Authorized to teach and advise Grades 7, 8, 9, and 10 classrooms.
                                    </p>
                                </div>

                                <div
                                    onClick={() =>
                                        setWorkspaceRbacForm((prev) => ({
                                            ...prev,
                                            department: 'SHS',
                                            departments: ['SHS'],
                                            is_dual_department: false,
                                            assigned_grade_level:
                                                prev.assigned_grade_level >= 11
                                                    ? prev.assigned_grade_level
                                                    : 11,
                                        }))
                                    }
                                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                                        workspaceRbacForm.department === 'SHS' &&
                                        !workspaceRbacForm.is_dual_department
                                            ? 'border-teal-600 bg-teal-50/40'
                                            : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800">
                                            SHS DEPARTMENT
                                        </span>
                                        {workspaceRbacForm.department === 'SHS' &&
                                            !workspaceRbacForm.is_dual_department && (
                                                <CheckCircle2 size={16} className="text-teal-600" />
                                            )}
                                    </div>
                                    <div className="text-sm font-extrabold text-slate-900">
                                        Senior High School Only
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Authorized to teach and advise Grades 11 and 12 (STEM, ABM, HUMSS, TVL, GAS).
                                    </p>
                                </div>

                                <div
                                    onClick={() =>
                                        setWorkspaceRbacForm((prev) => ({
                                            ...prev,
                                            departments: ['JHS', 'SHS'],
                                            is_dual_department: true,
                                        }))
                                    }
                                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                                        workspaceRbacForm.is_dual_department
                                            ? 'border-emerald-600 bg-emerald-50/40'
                                            : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                                            CROSS-DEPARTMENT (JHS + SHS)
                                        </span>
                                        {workspaceRbacForm.is_dual_department && (
                                            <CheckCircle2 size={16} className="text-emerald-600" />
                                        )}
                                    </div>
                                    <div className="text-sm font-extrabold text-slate-900">
                                        Dual-Department Authority
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Grant shared cross-department authority across both JHS (Grades 7–10) and SHS (Grades 11–12).
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Primary Grade Level & Daily Class Cap */}
                        <div>
                            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                Teaching Workload Caps
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Primary Homeroom / Grade Level Assignment
                                    </label>
                                    <select
                                        value={workspaceRbacForm.assigned_grade_level}
                                        onChange={(e) =>
                                            setWorkspaceRbacForm((prev) => ({
                                                ...prev,
                                                assigned_grade_level: Number(e.target.value),
                                            }))
                                        }
                                        className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                    >
                                        {(workspaceRbacForm.is_dual_department
                                            ? [7, 8, 9, 10, 11, 12]
                                            : workspaceRbacForm.department === 'SHS'
                                              ? [11, 12]
                                              : [7, 8, 9, 10]
                                        ).map((g) => (
                                            <option key={g} value={g}>
                                                Grade {g} ({g >= 11 ? 'Senior High School' : 'Junior High School'})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Max Teaching Classes Per Day (Hard Cap: 9)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="9"
                                        value={workspaceRbacForm.max_classes_per_day}
                                        onChange={(e) =>
                                            setWorkspaceRbacForm((prev) => ({
                                                ...prev,
                                                max_classes_per_day: Math.min(
                                                    9,
                                                    Math.max(1, Number(e.target.value || 9))
                                                ),
                                            }))
                                        }
                                        className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Max Weekly Contact Hours (DepEd Order 007)
                                    </label>
                                    <input
                                        type="number"
                                        min="5"
                                        max="40"
                                        value={workspaceRbacForm.max_weekly_hours}
                                        onChange={(e) =>
                                            setWorkspaceRbacForm((prev) => ({
                                                ...prev,
                                                max_weekly_hours: Number(e.target.value || 30),
                                            }))
                                        }
                                        className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 3: RBAC System Permission Flags */}
                        <div>
                            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                Teacher Roles
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {[
                                    {
                                        key: 'is_adviser_eligible',
                                        title: 'Classroom Adviser Eligibility',
                                        desc: 'Can be assigned as Homeroom Class Adviser for classrooms in their department.',
                                    },
                                    {
                                        key: 'is_department_head',
                                        title: 'Department Coordinator / Head',
                                        desc: 'Granted Master Teacher / Department Coordinator status for curriculum review.',
                                    },
                                ].map((item) => {
                                    const checked = Boolean(
                                        workspaceRbacForm.permissions?.[item.key]
                                    );
                                    return (
                                        <label
                                            key={item.key}
                                            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                                                checked
                                                    ? 'bg-emerald-50/40 border-emerald-300'
                                                    : 'bg-slate-50/60 border-slate-200'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) =>
                                                    setWorkspaceRbacForm((prev) => ({
                                                        ...prev,
                                                        permissions: {
                                                            ...prev.permissions,
                                                            [item.key]: e.target.checked,
                                                        },
                                                    }))
                                                }
                                                className="mt-0.5 w-4 h-4 accent-emerald-600"
                                            />
                                            <div>
                                                <div className="text-xs font-bold text-slate-900">
                                                    {item.title}
                                                </div>
                                                <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                                    {item.desc}
                                                </div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: TEACHER RBAC AUDIT & TRANSFER HISTORY LOG */}
                {workspaceTab === 'logs' && (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900 m-0">
                                    Teacher Change History
                                </h3>
                                <p className="text-xs text-slate-500 mt-1 mb-0">
                                    Record of department, subject, and role updates for {activeTeacher.name}.
                                </p>
                            </div>
                        </div>

                        {(activeTeacher.rbac_logs || []).length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                No assignment changes recorded yet for this teacher.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {(activeTeacher.rbac_logs || []).map((log) => (
                                    <div
                                        key={log.id}
                                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                                    >
                                        <div className="flex items-start gap-3">
                                            <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 shrink-0">
                                                {(log.action_type || 'role_update').replace(/_/g, ' ')}
                                            </span>
                                            <div>
                                                <div className="text-xs font-bold text-slate-900">
                                                    {log.summary}
                                                </div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">
                                                    Authorized by:{' '}
                                                    <strong>{log.actor_name || 'System Administrator'}</strong>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-[11px] font-mono text-slate-400 shrink-0">
                                            {log.created_at
                                                ? new Date(log.created_at).toLocaleString()
                                                : 'Just now'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }

    /* =========================================================================
       4-STEP ADD TEACHER WIZARD (EXACT FIGMA FLOW)
       ========================================================================= */
    if (isAddWizardOpen) {
        return (
            <AddTeacherWizard
                subjects={subjects}
                onCancel={() => setIsAddWizardOpen(false)}
                onSubmit={async (payload) => {
                    await onSaveTeacher(payload, null);
                    setIsAddWizardOpen(false);
                }}
            />
        );
    }

    const totalAssignedSubjectsCount = teachers.reduce(
        (sum, t) => sum + (Array.isArray(t.qualified_subject_ids) ? t.qualified_subject_ids.length : 0),
        0
    );
    const teacherNeedingSubjects = teachers.find(
        (t) => !Array.isArray(t.qualified_subject_ids) || t.qualified_subject_ids.length === 0
    );

    /* =========================================================================
       TOP-LEVEL DIRECTORY & ACTIVITY HISTORY VIEW (EXACT FIGMA)
       ========================================================================= */
    return (
        <div className="space-y-5">
            {/* Breadcrumb + Header */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Teachers</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Teachers
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            Manage faculty accounts, academic roles, and teaching assignments.
                        </p>
                    </div>

                    {!isSubAdmin && (
                    <button
                        type="button"
                        onClick={() => setIsAddWizardOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white transition-colors cursor-pointer border-0 shrink-0 self-start sm:self-auto"
                    >
                        <Plus size={15} />
                        <span>Add teacher</span>
                    </button>
                    )}
                </div>
            </div>

            {/* Soft Mint Summary Banner */}
            <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl px-5 py-4">
                <div className="text-sm font-bold text-slate-900">
                    {kpiStats.total} active {kpiStats.total === 1 ? 'teacher' : 'teachers'}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                    {totalAssignedSubjectsCount} teaching subject{totalAssignedSubjectsCount === 1 ? '' : 's'} assigned &middot;{' '}
                    {kpiStats.totalScheduledClasses} scheduled {kpiStats.totalScheduledClasses === 1 ? 'session' : 'sessions'}
                </div>
            </div>

            {/* Search + Department + Filters + Activity History Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center flex-wrap gap-2.5 flex-1">
                    <div className="relative flex-1 min-w-[200px] max-w-md">
                        <Search
                            size={14}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search teacher name or ID"
                            className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        />
                    </div>

                    <select
                        value={departmentFilter}
                        onChange={(e) => setDepartmentFilter(e.target.value)}
                        className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    >
                        <option value="ALL">All departments</option>
                        <option value="JHS">Junior high (7–10)</option>
                        <option value="SHS">Senior high (11–12)</option>
                        <option value="DUAL">Dual department</option>
                    </select>

                    <button
                        type="button"
                        onClick={() => setShowTeacherFilters((p) => !p)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer"
                    >
                        <SlidersHorizontal size={13} className="text-slate-500" />
                        <span>Filters</span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'logs' ? 'directory' : 'logs')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors shrink-0 ${
                        viewMode === 'logs'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                >
                    <History size={13} />
                    <span>{viewMode === 'logs' ? 'Back to teachers' : 'Activity history'}</span>
                </button>
            </div>

            {showTeacherFilters && (
                <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 flex items-center flex-wrap gap-3">
                    <span className="text-xs font-semibold text-slate-600">Grade level:</span>
                    <select
                        value={gradeFilter}
                        onChange={(e) => setGradeFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                    >
                        <option value="ALL">All grade levels (7–12)</option>
                        {[7, 8, 9, 10, 11, 12].map((g) => (
                            <option key={g} value={g}>Grade {g}</option>
                        ))}
                    </select>
                </div>
            )}

            {/* EMPTY STATE */}
            {teachers.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto mb-3">
                        <Users size={22} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 m-0">No teachers added yet</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
                        Add a teacher account, assign their department and teaching subjects, and track their weekly teaching load.
                    </p>
                    <button
                        type="button"
                        onClick={() => setIsAddWizardOpen(true)}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white cursor-pointer border-0"
                    >
                        <Plus size={15} />
                        <span>Add first teacher</span>
                    </button>
                </div>
            ) : viewMode === 'logs' ? (
                /* =================================================================
                   ACTIVITY HISTORY LOGS
                   ================================================================= */
                <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
                    <div className="mb-4">
                        <h3 className="text-base font-extrabold text-slate-900 m-0">
                            Teacher Activity History
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 mb-0">
                            Record of teacher department changes, subject updates, and role changes.
                        </p>
                    </div>

                    {globalAuditLogs.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                            No activity recorded yet.
                        </div>
                    ) : (
                        <>
                        <div className="space-y-2.5">
                            {globalAuditLogs
                                .slice((auditPage - 1) * TEACHER_PAGE_SIZE, auditPage * TEACHER_PAGE_SIZE)
                                .map((log) => (
                                <div
                                    key={`${log.teacher_employee_id}-${log.id}`}
                                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 shrink-0">
                                            {(log.action_type || 'role_update').replace(/_/g, ' ')}
                                        </span>
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">
                                                <span className="text-emerald-600">{log.teacher_name}</span>{' '}
                                                <span className="text-slate-400 font-mono text-[11px]">
                                                    ({log.teacher_employee_id})
                                                </span>{' '}
                                                &mdash; {log.summary}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                Authorized by:{' '}
                                                <strong>{log.actor_name || 'System Administrator'}</strong>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400 shrink-0">
                                        {log.created_at
                                            ? new Date(log.created_at).toLocaleString()
                                            : 'Recorded'}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-4 pt-4 border-t border-slate-100">
                            <Pagination
                                currentPage={auditPage}
                                totalItems={globalAuditLogs.length}
                                pageSize={TEACHER_PAGE_SIZE}
                                onPageChange={setAuditPage}
                            />
                        </div>
                        </>
                    )}
                </div>
            ) : viewMode === 'rbac' ? (
                /* =================================================================
                   RBAC PERMISSIONS & DEPARTMENT ALLOCATION MATRIX TABLE
                   ================================================================= */
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3.5 px-4">Teacher &amp; Credentials</th>
                                    <th className="py-3.5 px-4">Department &amp; Grade</th>
                                    <th className="py-3.5 px-4">Subjects</th>
                                    <th className="py-3.5 px-4">Roles</th>
                                    <th className="py-3.5 px-4">Teaching Load (Per Day / Week)</th>
                                    <th className="py-3.5 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {paginatedTeachers.map((teacher) => {
                                    const depts = getTeacherDepartments(teacher);
                                    const isDual = depts.includes('JHS') && depts.includes('SHS');
                                    const perms = getTeacherPermissions(teacher);
                                    const dailyCounts = getDailyClassCounts(teacher.id, schedules);
                                    const dailyHours = getDailyTeachingHours(teacher.id, schedules);
                                    const weeklyHours = Math.round(Object.values(dailyHours).reduce((a, b) => a + b, 0) * 100) / 100;
                                    const totalPeriods = Object.values(dailyCounts).reduce((a, b) => a + b, 0);

                                    const qualifiedObjs = (teacher.qualified_subject_ids || [])
                                        .map((sid) => subjects.find((s) => Number(s.id) === Number(sid)))
                                        .filter(Boolean);

                                    return (
                                        <tr
                                            key={teacher.id}
                                            className="hover:bg-slate-50/80 transition-colors"
                                        >
                                            <td className="py-4 px-4">
                                                <div className="font-extrabold text-slate-900">
                                                    {teacher.name}
                                                </div>
                                                <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                                    {teacher.employee_id} &bull; {teacher.email}
                                                </div>
                                                {teacher.temporary_password && (
                                                    <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-mono">
                                                        <Key size={10} />
                                                        <span>PW: {teacher.temporary_password}</span>
                                                    </div>
                                                )}
                                            </td>

                                            <td className="py-4 px-4">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    {depts.includes('JHS') && (
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            JHS (G7–10)
                                                        </span>
                                                    )}
                                                    {depts.includes('SHS') && (
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-50 text-teal-800 border border-teal-200">
                                                            SHS (G11–12)
                                                        </span>
                                                    )}
                                                    {isDual && (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Dual
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500 mt-1">
                                                    Primary: <strong>Grade {teacher.assigned_grade_level || (depts.includes('SHS') ? 11 : 7)}</strong> &bull; {teacher.specialization}
                                                </div>
                                            </td>

                                            <td className="py-4 px-4 max-w-[260px]">
                                                {qualifiedObjs.length > 0 ? (
                                                    <div className="flex items-center gap-1 flex-wrap">
                                                        {qualifiedObjs.slice(0, 4).map((s) => (
                                                            <span
                                                                key={s.id}
                                                                className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200"
                                                                title={`${s.name} (Grade ${s.grade_level})`}
                                                            >
                                                                {s.code}
                                                            </span>
                                                        ))}
                                                        {qualifiedObjs.length > 4 && (
                                                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700">
                                                                +{qualifiedObjs.length - 4} more
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">
                                                        All {teacher.specialization} subjects in dept
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-4 px-4">
                                                <div className="flex items-center gap-1 flex-wrap">
                                                    {perms.is_adviser_eligible && (
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Adviser
                                                        </span>
                                                    )}
                                                    {perms.is_department_head && (
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                            Dept Head
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="py-4 px-4">
                                                <div className="font-extrabold text-slate-900">
                                                    {weeklyHours} hrs/wk ({totalPeriods} classes)
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {DAYS.map((d) => `${d.slice(0, 3)}: ${dailyHours[d]}h`).join(' • ')}
                                                </div>
                                            </td>

                                            <td className="py-4 px-4 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedTeacherId(teacher.id);
                                                            setWorkspaceTab('allocations');
                                                        }}
                                                        className="px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer shadow-2xs"
                                                    >
                                                        Allocate Subjects
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedTeacherId(teacher.id);
                                                            setWorkspaceTab('schedule');
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border-0 cursor-pointer"
                                                        title="View Timetable"
                                                    >
                                                        View Timetable
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="p-4 border-t border-slate-100">
                        <Pagination
                            currentPage={teacherPage}
                            totalItems={filteredTeachers.length}
                            pageSize={TEACHER_PAGE_SIZE}
                            onPageChange={setTeacherPage}
                        />
                    </div>
                </div>
            ) : (
                /* =================================================================
                   CLEAN FIGMA TEACHER DIRECTORY TABLE + AMBER SUBJECTS CALLOUT
                   ================================================================= */
                <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                        <th className="py-3 px-4">TEACHER</th>
                                        <th className="py-3 px-4">TEACHER ID</th>
                                        <th className="py-3 px-4">DEPARTMENT</th>
                                        <th className="py-3 px-4">SPECIALIZATION</th>
                                        <th className="py-3 px-4">ADVISORY ROLE</th>
                                        <th className="py-3 px-4">WEEKLY LOAD</th>
                                        <th className="py-3 px-4 text-right">ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {paginatedTeachers.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-10 text-center text-slate-400">
                                                No teachers match your search or filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedTeachers.map((teacher) => {
                                            const depts = getTeacherDepartments(teacher);
                                            const isDual = depts.includes('JHS') && depts.includes('SHS');
                                            const deptName = isDual
                                                ? 'Dual department'
                                                : depts.includes('SHS')
                                                ? 'Senior high school'
                                                : 'Junior high school';
                                            const dailyHours = getDailyTeachingHours(teacher.id, schedules);
                                            const weeklyHours =
                                                Math.round(
                                                    Object.values(dailyHours).reduce((a, b) => a + b, 0) * 100
                                                ) / 100;
                                            const maxHrs = Number(teacher.max_weekly_hours || 30);
                                            const loadPct = Math.min(100, Math.round((weeklyHours / maxHrs) * 100));
                                            const isMenuOpen = openTeacherMenuId === teacher.id;

                                            return (
                                                <tr
                                                    key={teacher.id}
                                                    className="hover:bg-slate-50/60 transition-colors"
                                                >
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-semibold text-slate-900">
                                                            {teacher.name}
                                                        </div>
                                                        <div className="text-[11px] text-slate-400 mt-0.5">
                                                            {teacher.position || 'Teacher I'} &middot; Grade{' '}
                                                            {teacher.assigned_grade_level || (depts.includes('SHS') ? 11 : 7)}
                                                        </div>
                                                    </td>

                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <span className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                                                            {teacher.uuid || teacher.employee_id || '—'}
                                                        </span>
                                                    </td>

                                                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                        {deptName}
                                                    </td>

                                                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                        {teacher.specialization || 'General Education'}
                                                    </td>

                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        {(() => {
                                                            const advisoryClass = classes.find(
                                                                (c) => Number(c.adviser_id) === Number(teacher.id)
                                                            );
                                                            if (advisoryClass) {
                                                                return (
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                                                        Adviser &middot; {advisoryClass.name}
                                                                    </span>
                                                                );
                                                            }
                                                            return (
                                                                <span
                                                                    title={`Subject teacher (available to advise a Grade ${teacher.assigned_grade_level || (depts.includes('SHS') ? 11 : 7)} section)`}
                                                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80"
                                                                >
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                                                                    Subject teacher
                                                                </span>
                                                            );
                                                        })()}
                                                    </td>

                                                    <td className="py-3.5 px-4 min-w-[140px]">
                                                        <div className="text-xs font-semibold text-slate-800 tabular-nums">
                                                            {weeklyHours} / {maxHrs} hrs
                                                        </div>
                                                        <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1.5">
                                                            <div
                                                                className="h-full rounded-full bg-[#059669]"
                                                                style={{ width: `${loadPct}%` }}
                                                            />
                                                        </div>
                                                    </td>

                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap relative">
                                                        {isSubAdmin ? (
                                                            <span className="text-[11px] font-medium text-slate-400">
                                                                View only
                                                            </span>
                                                        ) : (
                                                        <div className="inline-flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedTeacherId(teacher.id);
                                                                    setWorkspaceTab('account');
                                                                }}
                                                                className="text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                                            >
                                                                Manage
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setOpenTeacherMenuId(isMenuOpen ? null : teacher.id)
                                                                }
                                                                aria-label="More actions"
                                                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
                                                            >
                                                                <MoreHorizontal size={15} />
                                                            </button>
                                                        </div>
                                                        )}

                                                        {isMenuOpen && (
                                                            <div className="absolute right-4 top-11 w-44 bg-white border border-slate-200 rounded-xl shadow-lg p-1 z-30 text-left">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenTeacherMenuId(null);
                                                                        setSelectedTeacherId(teacher.id);
                                                                        setWorkspaceTab('allocations');
                                                                    }}
                                                                    className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <BookOpen size={13} className="text-slate-400" />
                                                                    <span>Assign subjects</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenTeacherMenuId(null);
                                                                        setSelectedTeacherId(teacher.id);
                                                                        setWorkspaceTab('schedule');
                                                                    }}
                                                                    className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <CalendarCheck size={13} className="text-slate-400" />
                                                                    <span>View schedule</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenTeacherMenuId(null);
                                                                        handleOpenEdit(teacher);
                                                                    }}
                                                                    className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <Edit size={13} className="text-slate-400" />
                                                                    <span>Edit details</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenTeacherMenuId(null);
                                                                        handleDeleteTeacherAccount(teacher);
                                                                    }}
                                                                    className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <Trash2 size={13} />
                                                                    <span>Delete</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>
                            Showing {filteredTeachers.length}{' '}
                            {filteredTeachers.length === 1 ? 'teacher' : 'teachers'}
                        </span>
                        {filteredTeachers.length > TEACHER_PAGE_SIZE && (
                            <Pagination
                                currentPage={teacherPage}
                                totalItems={filteredTeachers.length}
                                pageSize={TEACHER_PAGE_SIZE}
                                onPageChange={setTeacherPage}
                            />
                        )}
                    </div>

                    {/* Amber Callout when a teacher has no teaching subjects assigned (Exact Figma) */}
                    {teacherNeedingSubjects && (
                        <div className="bg-[#FFFBEB] border border-amber-200/90 rounded-xl p-5 space-y-3">
                            <div>
                                <div className="text-sm font-bold text-amber-900">
                                    Teaching subjects need to be assigned
                                </div>
                                <p className="text-xs text-amber-800/85 mt-1 mb-0">
                                    {teacherNeedingSubjects.name} has no teaching subjects assigned. Add subjects before creating class periods.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedTeacherId(teacherNeedingSubjects.id);
                                    setWorkspaceTab('allocations');
                                }}
                                className="px-4 py-2 rounded-lg bg-white hover:bg-amber-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                            >
                                Assign subjects
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* =================================================================
               CREATE / EDIT TEACHER & RBAC PROVISIONING MODAL
               ================================================================= */}
            <StandardModal
                isOpen={isModalOpen}
                onClose={() => !saving && setIsModalOpen(false)}
                disableClose={saving}
                maxWidthClass="max-w-3xl"
                zIndexClass="z-[9990]"
                icon={ShieldCheck}
                title={
                    editingTeacher
                        ? `Edit Teacher — ${editingTeacher.name}`
                        : 'Add Teacher'
                }
                subtitle="Assign department (JHS or SHS), subjects, permissions, and daily class limit"
                footer={
                    <div className="flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            disabled={saving}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="teacher-rbac-modal-form"
                            disabled={saving}
                            className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer disabled:opacity-50"
                        >
                            {saving
                                ? 'Saving...'
                                : editingTeacher
                                  ? 'Save Changes'
                                  : 'Add Teacher'}
                        </button>
                    </div>
                }
            >
                <form id="teacher-rbac-modal-form" onSubmit={handleSubmitModal} className="space-y-6">
                            {formError && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-start gap-2">
                                    <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
                                    <span>{formError}</span>
                                </div>
                            )}

                            {/* 1. Teacher Info & Login */}
                            <div>
                                <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                    1. Teacher Info &amp; Login
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Full Name *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="e.g. Maria Clara Santos"
                                            value={formData.name}
                                            onChange={(e) =>
                                                setFormData({ ...formData, name: e.target.value })
                                            }
                                            className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                                            <Lock size={12} className="text-emerald-600" />
                                            <span>Teacher ID (Auto-Generated)</span>
                                        </label>
                                        <input
                                            type="text"
                                            readOnly
                                            disabled
                                            placeholder="Auto-generated on save"
                                            value={editingTeacher ? (editingTeacher.uuid || editingTeacher.employee_id || '') : ''}
                                            className="w-full px-3.5 py-2 text-xs font-mono bg-slate-100 text-slate-600 border border-slate-200 rounded-xl outline-none cursor-not-allowed"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Official DepEd / Portal Email *
                                        </label>
                                        <input
                                            type="email"
                                            required
                                            placeholder="teacher.name@deped.gov.ph"
                                            value={formData.email}
                                            onChange={(e) =>
                                                setFormData({ ...formData, email: e.target.value })
                                            }
                                            className="w-full px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            {editingTeacher
                                                ? 'Reset Login Password (Optional)'
                                                : 'Initial Portal Password *'}
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                required={!editingTeacher}
                                                placeholder={
                                                    editingTeacher
                                                        ? 'Leave blank to keep existing password'
                                                        : 'Default: password123'
                                                }
                                                value={formData.password}
                                                onChange={(e) =>
                                                    setFormData({
                                                        ...formData,
                                                        password: e.target.value,
                                                    })
                                                }
                                                className="w-full pl-3.5 pr-9 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-slate-400 hover:text-slate-600 cursor-pointer"
                                            >
                                                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 2. Department & Grade Level */}
                            <div>
                                <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                    2. Department &amp; Grade Level
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                                    <button
                                        type="button"
                                        onClick={() => handleDepartmentSwitchInForm('JHS', false)}
                                        className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all ${
                                            formData.department === 'JHS' &&
                                            !formData.is_dual_department
                                                ? 'border-emerald-600 bg-emerald-50/50'
                                                : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                    >
                                        <div className="text-xs font-extrabold text-emerald-700">
                                            JHS Department
                                        </div>
                                        <div className="text-[11px] text-slate-600 mt-0.5">
                                            Junior High (Grades 7–10)
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDepartmentSwitchInForm('SHS', false)}
                                        className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all ${
                                            formData.department === 'SHS' &&
                                            !formData.is_dual_department
                                                ? 'border-teal-600 bg-teal-50/50'
                                                : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                    >
                                        <div className="text-xs font-extrabold text-teal-800">
                                            SHS Department
                                        </div>
                                        <div className="text-[11px] text-slate-600 mt-0.5">
                                            Senior High (Grades 11–12)
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleDepartmentSwitchInForm(formData.department, true)
                                        }
                                        className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all ${
                                            formData.is_dual_department
                                                ? 'border-emerald-600 bg-emerald-50/50'
                                                : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                    >
                                        <div className="text-xs font-extrabold text-emerald-700">
                                            Dual Department (JHS + SHS)
                                        </div>
                                        <div className="text-[11px] text-slate-600 mt-0.5">
                                            Cross-Dept Access (Grades 7–12)
                                        </div>
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Faculty Rank / Position *
                                        </label>
                                        <select
                                            value={formData.position}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    position: e.target.value,
                                                })
                                            }
                                            className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                        >
                                            {DEPED_POSITIONS.map((pos) => (
                                                <option key={pos} value={pos}>
                                                    {pos}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Academic Specialization *
                                        </label>
                                        <select
                                            value={formData.specialization}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    specialization: e.target.value,
                                                })
                                            }
                                            className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                        >
                                            {SPECIALIZATIONS.map((s) => (
                                                <option key={s} value={s}>
                                                    {s}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Primary Grade Level *
                                        </label>
                                        <select
                                            value={formData.assigned_grade_level}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    assigned_grade_level: Number(e.target.value),
                                                })
                                            }
                                            className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                        >
                                            {(formData.is_dual_department
                                                ? [7, 8, 9, 10, 11, 12]
                                                : formData.department === 'SHS'
                                                  ? [11, 12]
                                                  : [7, 8, 9, 10]
                                            ).map((g) => (
                                                <option key={g} value={g}>
                                                    Grade {g} ({g >= 11 ? 'SHS' : 'JHS'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Max Classes / Day (Cap: 9)
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="9"
                                            value={formData.max_classes_per_day}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    max_classes_per_day: Math.min(
                                                        9,
                                                        Math.max(1, Number(e.target.value || 9))
                                                    ),
                                                })
                                            }
                                            className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* 3. Authorized Subject Allocations */}
                            <div>
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2.5">
                                    <div>
                                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider m-0">
                                            3. Assigned Subjects ({formData.qualified_subject_ids.length} Selected)
                                        </h4>
                                        <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                                            Only selected subjects can be assigned to this teacher.
                                        </p>
                                    </div>

                                    <input
                                        type="text"
                                        value={subjectSearch}
                                        onChange={(e) => setSubjectSearch(e.target.value)}
                                        placeholder="Filter subjects by name or code..."
                                        className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-600"
                                    />
                                </div>

                                {/* Quick Grade Select Buttons */}
                                <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                                    {(formData.is_dual_department
                                        ? [7, 8, 9, 10, 11, 12]
                                        : formData.department === 'SHS'
                                          ? [11, 12]
                                          : [7, 8, 9, 10]
                                    ).map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => selectAllSubjectsByGrade(g)}
                                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border-0 cursor-pointer"
                                        >
                                            Toggle All Grade {g}
                                        </button>
                                    ))}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[220px] overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                                    {modalAllowedSubjects.map((subj) => {
                                        const checked = formData.qualified_subject_ids.includes(
                                            Number(subj.id)
                                        );
                                        return (
                                            <label
                                                key={subj.id}
                                                className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                                                    checked
                                                        ? 'bg-emerald-50 border-emerald-400 font-bold text-slate-900'
                                                        : 'bg-white border-slate-200 text-slate-600'
                                                }`}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleFormSubject(subj.id)}
                                                        className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                                                    />
                                                    <div className="truncate">
                                                        <div className="truncate text-[11px] font-bold">
                                                            {subj.name}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400 font-mono">
                                                            {subj.code} &bull; {formatSubjectGradesShort(subj)} &bull; {subj.curriculum_version || 'DepEd'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 4. Teacher Roles */}
                            <div>
                                <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2.5">
                                    4. Teacher Roles
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {[
                                        {
                                            key: 'is_adviser_eligible',
                                            label: 'Classroom Adviser Eligible',
                                        },
                                        {
                                            key: 'is_department_head',
                                            label: 'Department Coordinator',
                                        },
                                    ].map((perm) => (
                                        <label
                                            key={perm.key}
                                            className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-800 cursor-pointer"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={Boolean(formData.permissions?.[perm.key])}
                                                onChange={(e) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        permissions: {
                                                            ...prev.permissions,
                                                            [perm.key]: e.target.checked,
                                                        },
                                                    }))
                                                }
                                                className="w-4 h-4 accent-emerald-600"
                                            />
                                            <span>{perm.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                </form>
            </StandardModal>
        </div>
    );
}
