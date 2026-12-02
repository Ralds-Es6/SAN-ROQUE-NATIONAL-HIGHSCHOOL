import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    BookOpen,
    Plus,
    Search,
    Eye,
    Edit3,
    Trash2,
    SlidersHorizontal,
    AlertTriangle,
    Award,
    MoreHorizontal,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../../components/notifications/notify';
import ConfirmationModal from '../../components/modals/ConfirmationModal';
import StandardModal from '../../components/modals/StandardModal';
import SlideOverDrawer from '../../components/modals/SlideOverDrawer';
import LoadingSpinner from '../../components/LoadingSpinner';

const JHS_GRADES = [7, 8, 9, 10];
const SHS_GRADES = [11, 12];
const ALL_GRADES = [7, 8, 9, 10, 11, 12];

const KEY_STAGES = [
    { value: 'Key Stage 3', label: 'Key Stage 3 (JHS Grades 7–10)', educationLevel: 'Junior High' },
    { value: 'Key Stage 4', label: 'Key Stage 4 (SHS Grades 11–12)', educationLevel: 'Senior High' },
];

const JHS_LEARNING_AREAS = [
    'Filipino',
    'English',
    'Mathematics',
    'Science',
    'Araling Panlipunan',
    'Values Education',
    'MAPEH',
    'TLE',
];

const JHS_SUBJECT_TYPES = ['Learning Area', 'Specialized'];
const SHS_SUBJECT_TYPES = ['Core', 'Applied', 'Elective', 'Specialized'];
const SHS_CURRICULA = ['Strengthened SHS', 'Legacy SHS'];
const SHS_TRACKS = ['Academic', 'TechPro', 'TVL', 'Sports', 'Arts and Design'];
const SHS_STRANDS = ['STEM', 'ABM', 'HUMSS', 'GAS', 'TVL-ICT', 'TVL-HE', 'TVL-IA'];

const CURRICULUM_BADGES = {
    MATATAG: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    'Strengthened SHS': 'bg-teal-100 text-teal-900 border-teal-300',
    'Legacy SHS': 'bg-amber-100 text-amber-900 border-amber-300',
};

const EMPTY_FORM = {
    code: '',
    name: '',
    description: '',
    education_level: 'Junior High',
    key_stage: 'Key Stage 3',
    learning_area: 'Mathematics',
    curriculum_version: 'MATATAG',
    subject_type: 'Learning Area',
    track: '',
    cluster: '',
    strand: '',
    nc_equivalent: '',
    weekly_hours: 4,
    color: '#059669',
    grade_levels: [7, 8, 9, 10],
    semesters_by_grade: {},
    prerequisite_ids: [],
};

function formatGradeList(subject) {
    const grades = Array.isArray(subject?.grade_levels) && subject.grade_levels.length > 0
        ? subject.grade_levels
        : subject?.grade_level
            ? [Number(subject.grade_level)]
            : [];
    if (grades.length === 0) return '—';
    const sorted = [...grades].sort((a, b) => a - b);
    if (sorted.length === 4 && sorted[0] === 7 && sorted[3] === 10) return 'Grades 7–10';
    if (sorted.length === 2 && sorted[0] === 11 && sorted[1] === 12) return 'Grades 11–12';
    return sorted.map((g) => `Grade ${g}`).join(', ');
}

export default function SubjectsMasterlistPage({ allSubjects = [], isSubAdmin = false, onRefreshGlobalSubjects }) {
    const [rows, setRows] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 10, total: 0 });
    const [filterOptions, setFilterOptions] = useState({
        learning_areas: [],
        tracks: [],
        strands: [],
        clusters: [],
    });
    const [loading, setLoading] = useState(true);

    // Filters (Section 5.B: Grade Level, Key Stage, Learning Area, Subject Type, Track/Strand, Search)
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [gradeFilter, setGradeFilter] = useState('');
    const [keyStageFilter, setKeyStageFilter] = useState('');
    const [learningAreaFilter, setLearningAreaFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [trackFilter, setTrackFilter] = useState('');
    const [strandFilter, setStrandFilter] = useState('');
    const [page, setPage] = useState(1);

    // Add / Edit Modal
    const [formModal, setFormModal] = useState({ isOpen: false, mode: 'create', subject: null });
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [prereqSearch, setPrereqSearch] = useState('');
    const [formError, setFormError] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // View & Delete Modals + Filters Drawer + Row Action Menu
    const [viewModal, setViewModal] = useState({ isOpen: false, subject: null, loading: false });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, subject: null, loading: false });
    const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false);
    const [openActionRowId, setOpenActionRowId] = useState(null);
    const [draftFilters, setDraftFilters] = useState({
        grade: '',
        keyStage: '',
        learningArea: '',
        type: '',
        track: '',
        strand: '',
    });

    const activeFilterCount = [gradeFilter, keyStageFilter, learningAreaFilter, typeFilter, trackFilter, strandFilter].filter(Boolean).length;

    const openFiltersDrawer = () => {
        setDraftFilters({
            grade: gradeFilter,
            keyStage: keyStageFilter,
            learningArea: learningAreaFilter,
            type: typeFilter,
            track: trackFilter,
            strand: strandFilter,
        });
        setFiltersDrawerOpen(true);
    };

    const applyDrawerFilters = () => {
        setGradeFilter(draftFilters.grade);
        setKeyStageFilter(draftFilters.keyStage);
        setLearningAreaFilter(draftFilters.learningArea);
        setTypeFilter(draftFilters.type);
        setTrackFilter(draftFilters.track);
        setStrandFilter(draftFilters.strand);
        setPage(1);
        setFiltersDrawerOpen(false);
    };

    const resetDrawerFilters = () => {
        setDraftFilters({ grade: '', keyStage: '', learningArea: '', type: '', track: '', strand: '' });
        resetFilters();
        setFiltersDrawerOpen(false);
    };

    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 250);
        return () => clearTimeout(t);
    }, [search]);

    const fetchSubjects = useCallback(async () => {
        setLoading(true);
        try {
            const res = await srnhsApi.getSubjectsPaginated({
                page,
                per_page: 10,
                search: debouncedSearch || undefined,
                grade_level: gradeFilter || undefined,
                key_stage: keyStageFilter || undefined,
                learning_area: learningAreaFilter || undefined,
                subject_type: typeFilter || undefined,
                track: trackFilter || undefined,
                strand: strandFilter || undefined,
            });
            setRows(res.data || []);
            setMeta(res.meta || { current_page: 1, last_page: 1, per_page: 10, total: 0 });
            if (res.filter_options) {
                setFilterOptions(res.filter_options);
            }
        } catch (err) {
            notify.error('Failed to Load Subjects', err.response?.data?.message || err.message);
        } finally {
            setLoading(false);
        }
    }, [page, debouncedSearch, gradeFilter, keyStageFilter, learningAreaFilter, typeFilter, trackFilter, strandFilter]);

    useEffect(() => {
        fetchSubjects();
    }, [fetchSubjects]);

    const resetFilters = () => {
        setSearch('');
        setDebouncedSearch('');
        setGradeFilter('');
        setKeyStageFilter('');
        setLearningAreaFilter('');
        setTypeFilter('');
        setTrackFilter('');
        setStrandFilter('');
        setPage(1);
    };

    const isShsFilterActive = keyStageFilter === 'Key Stage 4' || Number(gradeFilter) >= 11;

    const handleStageSwitchInForm = (educationLevel) => {
        const isShs = educationLevel === 'Senior High';
        setFieldErrors({});
        setFormError(null);
        setFormData((prev) => ({
            ...prev,
            education_level: educationLevel,
            key_stage: isShs ? 'Key Stage 4' : 'Key Stage 3',
            curriculum_version: isShs
                ? (SHS_CURRICULA.includes(prev.curriculum_version) ? prev.curriculum_version : 'Strengthened SHS')
                : 'MATATAG',
            subject_type: isShs
                ? (SHS_SUBJECT_TYPES.includes(prev.subject_type) ? prev.subject_type : 'Core')
                : (JHS_SUBJECT_TYPES.includes(prev.subject_type) ? prev.subject_type : 'Learning Area'),
            learning_area: isShs
                ? (prev.learning_area || 'Core')
                : (JHS_LEARNING_AREAS.includes(prev.learning_area) ? prev.learning_area : 'Mathematics'),
            grade_levels: isShs ? [11] : [7, 8, 9, 10],
            track: isShs ? prev.track : '',
            cluster: isShs ? prev.cluster : '',
            strand: isShs ? prev.strand : '',
            nc_equivalent: isShs ? prev.nc_equivalent : '',
            semesters_by_grade: isShs ? prev.semesters_by_grade : {},
            prerequisite_ids: isShs ? prev.prerequisite_ids : [],
        }));
    };

    const openCreateModal = () => {
        setFormError(null);
        setFieldErrors({});
        setPrereqSearch('');
        setFormData(EMPTY_FORM);
        setFormModal({ isOpen: true, mode: 'create', subject: null });
    };

    const openEditModal = (subj) => {
        const semestersByGrade = {};
        if (Array.isArray(subj.semesters)) {
            subj.semesters.forEach((s) => {
                if (s.grade_level && s.semester) {
                    semestersByGrade[s.grade_level] = s.semester;
                }
            });
        }
        const grades = Array.isArray(subj.grade_levels) && subj.grade_levels.length > 0
            ? subj.grade_levels.map(Number)
            : [Number(subj.grade_level || 7)];

        const isShs = (subj.education_level === 'Senior High') || grades.some((g) => g >= 11);

        setFormError(null);
        setFieldErrors({});
        setPrereqSearch('');
        setFormData({
            code: subj.code || '',
            name: subj.name || '',
            description: subj.description || '',
            education_level: isShs ? 'Senior High' : 'Junior High',
            key_stage: subj.key_stage || (isShs ? 'Key Stage 4' : 'Key Stage 3'),
            learning_area: subj.learning_area || subj.cluster || subj.name || '',
            curriculum_version: isShs ? (subj.curriculum_version || 'Strengthened SHS') : 'MATATAG',
            subject_type: subj.subject_type || (isShs ? 'Core' : 'Learning Area'),
            track: subj.track || '',
            cluster: subj.cluster || '',
            strand: subj.strand || '',
            nc_equivalent: subj.nc_equivalent || '',
            weekly_hours: subj.weekly_hours || 4,
            color: subj.color || '#059669',
            grade_levels: grades,
            semesters_by_grade: semestersByGrade,
            prerequisite_ids: Array.isArray(subj.prerequisite_ids) ? subj.prerequisite_ids.map(Number) : [],
        });
        setFormModal({ isOpen: true, mode: 'edit', subject: subj });
    };

    const openViewModal = async (subj) => {
        setViewModal({ isOpen: true, subject: subj, loading: true });
        try {
            const full = await srnhsApi.getSubject(subj.id);
            setViewModal({ isOpen: true, subject: full, loading: false });
        } catch {
            setViewModal({ isOpen: true, subject: subj, loading: false });
        }
    };

    const handleToggleFormGrade = (gradeNum) => {
        setFormData((prev) => {
            const exists = prev.grade_levels.includes(gradeNum);
            const nextGrades = exists
                ? prev.grade_levels.filter((g) => g !== gradeNum)
                : [...prev.grade_levels, gradeNum].sort((a, b) => a - b);
            return { ...prev, grade_levels: nextGrades };
        });
        if (fieldErrors.grade_levels) {
            setFieldErrors((prev) => ({ ...prev, grade_levels: null }));
        }
    };

    const handleSaveForm = async (e) => {
        e.preventDefault();
        setFormError(null);
        setFieldErrors({});

        if (!formData.grade_levels || formData.grade_levels.length === 0) {
            setFieldErrors({ grade_levels: ['Please select at least one applicable grade level.'] });
            return;
        }

        const isShs = formData.education_level === 'Senior High';

        setSubmitting(true);
        try {
            const payload = {
                code: formData.code.trim().toUpperCase() || null,
                name: formData.name.trim(),
                description: formData.description.trim() || null,
                education_level: formData.education_level,
                key_stage: isShs ? 'Key Stage 4' : 'Key Stage 3',
                learning_area: formData.learning_area.trim() || formData.name.trim(),
                curriculum_version: isShs ? formData.curriculum_version : 'MATATAG',
                subject_type: formData.subject_type,
                track: isShs ? (formData.track.trim() || null) : null,
                cluster: isShs ? (formData.cluster.trim() || null) : null,
                strand: isShs ? (formData.strand.trim() || null) : null,
                nc_equivalent: isShs ? (formData.nc_equivalent.trim() || null) : null,
                weekly_hours: Number(formData.weekly_hours) || 4,
                color: formData.color || '#059669',
                grade_levels: formData.grade_levels.map((g) => ({
                    grade_level: g,
                    semester: g >= 11 ? (formData.semesters_by_grade[g] || null) : null,
                })),
                prerequisite_ids: isShs ? formData.prerequisite_ids : [],
            };

            if (formModal.mode === 'create') {
                const res = await srnhsApi.createSubject(payload);
                notify.createSuccess('Subject Added', res.message || 'Subject added to Subject Management.');
            } else {
                const res = await srnhsApi.updateSubject(formModal.subject.id, payload);
                notify.success('Subject Updated', res.message || 'Subject updated successfully.');
            }

            setFormModal({ isOpen: false, mode: 'create', subject: null });
            await fetchSubjects();
            if (onRefreshGlobalSubjects) await onRefreshGlobalSubjects();
        } catch (err) {
            const serverFieldErrors = err.response?.data?.errors || {};
            setFieldErrors(serverFieldErrors);
            const msg = err.response?.data?.message || err.message || 'Unable to save subject.';
            setFormError(msg);
            notify.error('Save Failed', msg);
        } finally {
            setSubmitting(false);
        }
    };

    const requestDeleteSubject = (subj) => {
        setDeleteModal({ isOpen: true, subject: subj, loading: false });
    };

    const executeDeleteSubject = async () => {
        if (!deleteModal.subject) return;
        setDeleteModal((prev) => ({ ...prev, loading: true }));
        try {
            const res = await srnhsApi.deleteSubject(deleteModal.subject.id);
            notify.deleteSuccess('Subject Deleted', res.message || 'Subject removed.');
            setDeleteModal({ isOpen: false, subject: null, loading: false });
            await fetchSubjects();
            if (onRefreshGlobalSubjects) await onRefreshGlobalSubjects();
        } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Unable to delete subject.';
            notify.error('Deletion Restricted', msg);
            setDeleteModal({ isOpen: false, subject: null, loading: false });
        }
    };

    const availablePrereqOptions = useMemo(() => {
        const q = prereqSearch.trim().toLowerCase();
        return allSubjects
            .filter((s) => Number(s.id) !== Number(formModal.subject?.id || 0))
            .filter((s) => s.education_level === 'Senior High')
            .filter((s) => !q || s.code?.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q))
            .slice(0, 40);
    }, [allSubjects, prereqSearch, formModal.subject]);

    const formIsShs = formData.education_level === 'Senior High';
    const startItem = meta.total === 0 ? 0 : (meta.current_page - 1) * (meta.per_page || 10) + 1;
    const endItem = Math.min(meta.total, meta.current_page * (meta.per_page || 10));

    return (
        <div className="space-y-5">
            {/* ── Breadcrumb + Header ── */}
            <div>
                <div className="text-xs text-slate-400 font-medium mb-2">
                    <span>Admin portal</span>
                    <span className="mx-1.5">/</span>
                    <span className="text-slate-600">Subjects</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                            Subject catalog
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                            DepEd MATATAG and senior high curriculum &middot; {meta.total} subject{meta.total === 1 ? '' : 's'}
                        </p>
                    </div>

                    {!isSubAdmin && (
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white transition-colors cursor-pointer border-0 shrink-0 self-start sm:self-auto"
                    >
                        <Plus size={15} />
                        <span>Add subject</span>
                    </button>
                    )}
                </div>
            </div>

            {/* ── Search + Filters Toolbar ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-1 max-w-xl">
                    <div className="relative flex-1">
                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search subject name or code"
                            className="w-full pl-9 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669] transition-colors"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={openFiltersDrawer}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer transition-colors shrink-0"
                    >
                        <SlidersHorizontal size={13} className="text-slate-500" />
                        <span>Filters</span>
                        {activeFilterCount > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] text-[10px] font-bold">
                                {activeFilterCount}
                            </span>
                        )}
                    </button>
                </div>

                <div className="text-xs font-medium text-slate-400 shrink-0">
                    Grades 7–12
                </div>
            </div>

            {/* ── Clean Subject Catalog Table ── */}
            <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <div className="p-12">
                        <LoadingSpinner text="Loading DepEd Grades 7–12 subjects..." />
                    </div>
                ) : rows.length === 0 ? (
                    <div className="p-12 text-center">
                        <BookOpen size={30} className="mx-auto text-emerald-300 mb-2.5" />
                        <h3 className="text-sm font-bold text-slate-900 m-0">No subjects matched</h3>
                        <p className="text-xs text-slate-500 mt-1 mb-4">
                            Adjust your filters or click Add subject to register a DepEd Grades 7–12 subject.
                        </p>
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white border-0 cursor-pointer"
                        >
                            Reset filters
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3 px-4">CODE</th>
                                    <th className="py-3 px-4">SUBJECT</th>
                                    <th className="py-3 px-4">GRADE LEVEL</th>
                                    <th className="py-3 px-4">KEY STAGE</th>
                                    <th className="py-3 px-4">TYPE</th>
                                    <th className="py-3 px-4 text-right w-16" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {rows.map((subj) => {
                                    const isShs = subj.education_level === 'Senior High' || Number(subj.grade_level) >= 11;
                                    const keyStageLabel = subj.key_stage || (isShs ? 'Key Stage 4' : 'Key Stage 3');
                                    const isMenuOpen = openActionRowId === subj.id;

                                    return (
                                        <tr key={subj.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="py-3.5 px-4 font-mono text-[11px] font-medium text-slate-500 whitespace-nowrap">
                                                {subj.code || '—'}
                                            </td>

                                            <td className="py-3.5 px-4 min-w-[200px]">
                                                <div className="font-semibold text-slate-900 leading-snug">
                                                    {subj.name}
                                                </div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#059669] mt-0.5">
                                                    {subj.curriculum_version || (isShs ? 'Strengthened SHS' : 'MATATAG')}
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                {formatGradeList(subj)}
                                            </td>

                                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                {keyStageLabel}
                                            </td>

                                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                {subj.subject_type || 'Learning area'}
                                            </td>

                                            <td className="py-3.5 px-4 text-right whitespace-nowrap relative">
                                                <button
                                                    type="button"
                                                    onClick={() => setOpenActionRowId(isMenuOpen ? null : subj.id)}
                                                    aria-label="Subject actions"
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
                                                >
                                                    <MoreHorizontal size={16} />
                                                </button>

                                                {isMenuOpen && (
                                                    <div className="absolute right-4 top-10 w-40 bg-white border border-slate-200 rounded-xl shadow-lg p-1 z-30 text-left">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setOpenActionRowId(null);
                                                                openViewModal(subj);
                                                            }}
                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                        >
                                                            <Eye size={13} className="text-slate-400" />
                                                            <span>View details</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setOpenActionRowId(null);
                                                                openEditModal(subj);
                                                            }}
                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                        >
                                                            <Edit3 size={13} className="text-slate-400" />
                                                            <span>Edit subject</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setOpenActionRowId(null);
                                                                requestDeleteSubject(subj);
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
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ── Clean Footer Pagination (Matches Figma) ── */}
            {!loading && meta.total > 0 && (
                <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-400">
                        Showing {startItem}–{endItem} of {meta.total} subjects
                    </span>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={meta.current_page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 border border-slate-200 font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={meta.current_page >= meta.last_page}
                            onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 border border-slate-200 font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}

            {/* ── Right-Side Subject Filters Drawer (Exact Figma) ── */}
            <SlideOverDrawer
                isOpen={filtersDrawerOpen}
                onClose={() => setFiltersDrawerOpen(false)}
                title="Subject filters"
                subtitle="Refine the catalog without leaving your place."
                footer={
                    <>
                        <button
                            type="button"
                            onClick={resetDrawerFilters}
                            className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                        >
                            Reset filters
                        </button>
                        <button
                            type="button"
                            onClick={applyDrawerFilters}
                            className="px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                        >
                            Apply filters
                        </button>
                    </>
                }
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Grade level
                        </label>
                        <select
                            value={draftFilters.grade}
                            onChange={(e) => {
                                const val = e.target.value;
                                setDraftFilters((prev) => ({
                                    ...prev,
                                    grade: val,
                                    track: val && Number(val) <= 10 ? '' : prev.track,
                                    strand: val && Number(val) <= 10 ? '' : prev.strand,
                                }));
                            }}
                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        >
                            <option value="">All grade levels</option>
                            {ALL_GRADES.map((g) => (
                                <option key={g} value={g}>
                                    Grade {g} ({g <= 10 ? 'JHS · MATATAG' : 'SHS'})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Key stage
                        </label>
                        <select
                            value={draftFilters.keyStage}
                            onChange={(e) => {
                                const val = e.target.value;
                                setDraftFilters((prev) => ({
                                    ...prev,
                                    keyStage: val,
                                    track: val === 'Key Stage 3' ? '' : prev.track,
                                    strand: val === 'Key Stage 3' ? '' : prev.strand,
                                }));
                            }}
                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        >
                            <option value="">All key stages</option>
                            {KEY_STAGES.map((ks) => (
                                <option key={ks.value} value={ks.value}>{ks.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Learning area
                        </label>
                        <select
                            value={draftFilters.learningArea}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, learningArea: e.target.value }))}
                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        >
                            <option value="">All learning areas</option>
                            {(filterOptions.learning_areas || []).map((la) => (
                                <option key={la} value={la}>{la}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Subject type
                        </label>
                        <select
                            value={draftFilters.type}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, type: e.target.value }))}
                            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                        >
                            <option value="">All subject types</option>
                            {[...JHS_SUBJECT_TYPES, ...SHS_SUBJECT_TYPES.filter((t) => !JHS_SUBJECT_TYPES.includes(t))].map((st) => (
                                <option key={st} value={st}>{st}</option>
                            ))}
                        </select>
                    </div>

                    <div className="pt-4 border-t border-slate-200/80 space-y-4">
                        <div className="text-xs font-bold text-slate-900">
                            Senior high curriculum
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Track
                            </label>
                            <select
                                value={draftFilters.track}
                                onChange={(e) => setDraftFilters((prev) => ({ ...prev, track: e.target.value }))}
                                className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            >
                                <option value="">All tracks</option>
                                {(filterOptions.tracks?.length ? filterOptions.tracks : SHS_TRACKS).map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Strand
                            </label>
                            <select
                                value={draftFilters.strand}
                                onChange={(e) => setDraftFilters((prev) => ({ ...prev, strand: e.target.value }))}
                                className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            >
                                <option value="">All strands</option>
                                {(filterOptions.strands?.length ? filterOptions.strands : SHS_STRANDS).map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </SlideOverDrawer>

            {/* ── Delete Subject Confirmation Modal (Section 4.C) ── */}
            <ConfirmationModal
                isOpen={deleteModal.isOpen}
                onClose={() => !deleteModal.loading && setDeleteModal({ isOpen: false, subject: null, loading: false })}
                onConfirm={executeDeleteSubject}
                title="Delete Subject?"
                message={`Are you sure you want to permanently delete "${deleteModal.subject?.name || ''}" (${deleteModal.subject?.code || ''})? Deletion is blocked if the subject is currently used by classroom schedules, teacher qualifications, or student academic records.`}
                confirmLabel="Delete Subject"
                confirmVariant="danger"
                isLoading={deleteModal.loading}
            />

            {/* ── Add / Edit Subject Slide-Over Drawer (Matches Figma Drawer Hierarchy) ── */}
            <StandardModal
                isOpen={formModal.isOpen}
                onClose={() => !submitting && setFormModal({ isOpen: false, mode: 'create', subject: null })}
                disableClose={submitting}
                eyebrow="Subject catalog"
                title={formModal.mode === 'create' ? 'Add subject' : `Edit ${formModal.subject?.code || formModal.subject?.name}`}
                subtitle={formIsShs ? 'Key Stage 4 · Senior high school (Grades 11–12)' : 'Key Stage 3 · Junior high school MATATAG (Grades 7–10)'}
                icon={BookOpen}
                maxWidthClass="max-w-lg"
                footer={(
                    <>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setFormModal({ isOpen: false, mode: 'create', subject: null })}
                            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="subjectMasterlistForm"
                            disabled={submitting}
                            className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white border-0 cursor-pointer disabled:opacity-50"
                        >
                            {submitting ? 'Saving...' : formModal.mode === 'create' ? 'Add subject' : 'Save changes'}
                        </button>
                    </>
                )}
            >
                <form id="subjectMasterlistForm" onSubmit={handleSaveForm} className="space-y-5">
                    {formError && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2">
                            <AlertTriangle size={15} className="text-red-600 shrink-0 mt-0.5" />
                            <span>{formError}</span>
                        </div>
                    )}

                    {/* 1. Key Stage & Grade Scope */}
                    <div className="space-y-3">
                        <div className="text-xs font-bold text-slate-900">Key stage &amp; grade scope</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => handleStageSwitchInForm('Junior High')}
                                className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                                    !formIsShs
                                        ? 'border-[#059669] bg-[#EAF6F0]'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                                <div className="text-xs font-semibold text-slate-900">
                                    Junior high (Key Stage 3)
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                    Grades 7–10 &middot; MATATAG
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleStageSwitchInForm('Senior High')}
                                className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                                    formIsShs
                                        ? 'border-[#059669] bg-[#EAF6F0]'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                                <div className="text-xs font-semibold text-slate-900">
                                    Senior high (Key Stage 4)
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                    Grades 11–12 &middot; DepEd SHS
                                </div>
                            </button>
                        </div>

                        <div className="pt-1">
                            <span className="block text-xs font-semibold text-slate-700 mb-2">
                                Applicable grade levels *
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {(formIsShs ? SHS_GRADES : JHS_GRADES).map((g) => {
                                    const selected = formData.grade_levels.includes(g);
                                    return (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => handleToggleFormGrade(g)}
                                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                                                selected
                                                    ? 'bg-[#059669] text-white border-[#059669]'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                            }`}
                                        >
                                            Grade {g}
                                        </button>
                                    );
                                })}
                            </div>
                            {fieldErrors.grade_levels?.[0] && (
                                <p className="text-[11px] font-medium text-red-600 mt-1.5 mb-0">{fieldErrors.grade_levels[0]}</p>
                            )}
                        </div>

                        {formIsShs && formData.grade_levels.some((g) => g >= 11) && (
                            <div className="space-y-2 pt-2">
                                {formData.grade_levels.filter((g) => g >= 11).map((g) => (
                                    <div key={g} className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                                        <span className="text-xs font-semibold text-slate-700">Grade {g} semester</span>
                                        <select
                                            value={formData.semesters_by_grade[g] || ''}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    semesters_by_grade: {
                                                        ...prev.semesters_by_grade,
                                                        [g]: e.target.value,
                                                    },
                                                }))
                                            }
                                            className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1"
                                        >
                                            <option value="">Full year / both</option>
                                            <option value="1st Semester">1st Semester</option>
                                            <option value="2nd Semester">2nd Semester</option>
                                        </select>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* 2. Subject Details (Clean Stacked Hierarchy) */}
                    <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="text-xs font-bold text-slate-900">Subject details</div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Subject name *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={(e) => {
                                    setFormData({ ...formData, name: e.target.value });
                                    if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: null }));
                                }}
                                placeholder="Official DepEd subject name"
                                className={`w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border rounded-lg outline-none focus:border-[#059669] ${
                                    fieldErrors.name ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                                }`}
                            />
                            {fieldErrors.name?.[0] && (
                                <p className="text-[11px] font-medium text-red-600 mt-1 mb-0">{fieldErrors.name[0]}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Subject code (optional)
                                </label>
                                <input
                                    type="text"
                                    value={formData.code}
                                    onChange={(e) => {
                                        setFormData({ ...formData, code: e.target.value });
                                        if (fieldErrors.code) setFieldErrors((p) => ({ ...p, code: null }));
                                    }}
                                    placeholder={formIsShs ? 'e.g. SSHS-CORE-006' : 'e.g. JHS-TLE-ICT'}
                                    className={`w-full px-3.5 py-2.5 text-xs font-mono text-slate-900 bg-white border rounded-lg outline-none focus:border-[#059669] ${
                                        fieldErrors.code ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
                                    }`}
                                />
                                {fieldErrors.code?.[0] && (
                                    <p className="text-[11px] font-medium text-red-600 mt-1 mb-0">{fieldErrors.code[0]}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Weekly hours
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={12}
                                    value={formData.weekly_hours}
                                    onChange={(e) => setFormData({ ...formData, weekly_hours: e.target.value })}
                                    className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Learning area *
                            </label>
                            <input
                                type="text"
                                required
                                list="deped-learning-areas"
                                value={formData.learning_area}
                                onChange={(e) => setFormData({ ...formData, learning_area: e.target.value })}
                                placeholder={formIsShs ? 'e.g. STEM or Core' : 'e.g. Mathematics'}
                                className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            />
                            <datalist id="deped-learning-areas">
                                {JHS_LEARNING_AREAS.map((la) => (
                                    <option key={la} value={la} />
                                ))}
                            </datalist>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Subject type *
                            </label>
                            <select
                                value={formData.subject_type}
                                onChange={(e) => setFormData({ ...formData, subject_type: e.target.value })}
                                className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            >
                                {(formIsShs ? SHS_SUBJECT_TYPES : JHS_SUBJECT_TYPES).map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Description (optional)
                            </label>
                            <textarea
                                rows={2}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Curriculum notes or competencies..."
                                className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            />
                        </div>
                    </div>

                    {/* 3. Senior High School Track / Strand / Curriculum (Shown only for Grades 11–12) */}
                    {formIsShs && (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider m-0">
                                3. Senior High School Classification &amp; Track / Strand
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        SHS Curriculum Reference *
                                    </label>
                                    <select
                                        value={formData.curriculum_version}
                                        onChange={(e) => setFormData({ ...formData, curriculum_version: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                    >
                                        {SHS_CURRICULA.map((cv) => (
                                            <option key={cv} value={cv}>{cv}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Track / Pathway (Optional)
                                    </label>
                                    <select
                                        value={formData.track}
                                        onChange={(e) => setFormData({ ...formData, track: e.target.value })}
                                        className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                    >
                                        <option value="">All / Core Subject</option>
                                        {SHS_TRACKS.map((t) => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Strand (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        list="shs-strands-list"
                                        value={formData.strand}
                                        onChange={(e) => setFormData({ ...formData, strand: e.target.value })}
                                        placeholder="e.g. STEM, ABM, HUMSS..."
                                        className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                    />
                                    <datalist id="shs-strands-list">
                                        {SHS_STRANDS.map((st) => (
                                            <option key={st} value={st} />
                                        ))}
                                    </datalist>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Cluster / Specialization Group (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.cluster}
                                        onChange={(e) => setFormData({ ...formData, cluster: e.target.value })}
                                        placeholder="e.g. STEM, ICT Support..."
                                        className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        TESDA NC Equivalent (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.nc_equivalent}
                                        onChange={(e) => setFormData({ ...formData, nc_equivalent: e.target.value })}
                                        placeholder="e.g. NC II, NC III"
                                        className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-600"
                                    />
                                </div>
                            </div>

                            {availablePrereqOptions.length > 0 && (
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <span className="text-xs font-bold text-slate-700">
                                            Prerequisites ({formData.prerequisite_ids.length} selected)
                                        </span>
                                        <input
                                            type="text"
                                            value={prereqSearch}
                                            onChange={(e) => setPrereqSearch(e.target.value)}
                                            placeholder="Filter prerequisites..."
                                            className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-600"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-2 bg-white rounded-xl border border-slate-200">
                                        {availablePrereqOptions.map((s) => {
                                            const checked = formData.prerequisite_ids.includes(Number(s.id));
                                            return (
                                                <label
                                                    key={s.id}
                                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                                        checked ? 'bg-emerald-50 border-emerald-400 font-bold text-slate-900' : 'bg-white border-slate-200 text-slate-600'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => {
                                                            const sid = Number(s.id);
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                prerequisite_ids: checked
                                                                    ? prev.prerequisite_ids.filter((id) => id !== sid)
                                                                    : [...prev.prerequisite_ids, sid],
                                                            }));
                                                        }}
                                                        className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                                                    />
                                                    <span className="font-mono text-[10px] text-slate-500 shrink-0">{s.code}</span>
                                                    <span className="truncate text-[11px]">{s.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </form>
            </StandardModal>

            {/* ── View Subject Details Standard Modal ── */}
            <StandardModal
                isOpen={Boolean(viewModal.isOpen && viewModal.subject)}
                onClose={() => setViewModal({ isOpen: false, subject: null, loading: false })}
                title={viewModal.subject?.name || 'Subject Details'}
                subtitle={viewModal.subject ? `${viewModal.subject.code} • ${viewModal.subject.curriculum_version}` : ''}
                icon={BookOpen}
                maxWidthClass="max-w-2xl"
                footer={(
                    <button
                        type="button"
                        onClick={() => setViewModal({ isOpen: false, subject: null, loading: false })}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer"
                    >
                        Close
                    </button>
                )}
            >
                {viewModal.subject && (
                    <div className="space-y-4 text-xs">
                        {viewModal.subject.description && (
                            <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 m-0 leading-relaxed">
                                {viewModal.subject.description}
                            </p>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Key Stage</div>
                                <div className="font-extrabold text-slate-900 mt-0.5">
                                    {viewModal.subject.key_stage || (viewModal.subject.education_level === 'Senior High' ? 'Key Stage 4' : 'Key Stage 3')}
                                </div>
                            </div>
                            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Applicable Grades</div>
                                <div className="font-extrabold text-slate-900 mt-0.5">{formatGradeList(viewModal.subject)}</div>
                            </div>
                            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Learning Area</div>
                                <div className="font-extrabold text-slate-900 mt-0.5">
                                    {viewModal.subject.learning_area || viewModal.subject.cluster || viewModal.subject.name}
                                </div>
                            </div>
                            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Subject Type</div>
                                <div className="font-extrabold text-slate-900 mt-0.5">{viewModal.subject.subject_type}</div>
                            </div>
                            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                <div className="text-[10px] font-bold uppercase text-slate-400">Curriculum</div>
                                <div className="font-extrabold text-slate-900 mt-0.5">{viewModal.subject.curriculum_version}</div>
                            </div>
                            {viewModal.subject.education_level === 'Senior High' && (
                                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Track / Strand</div>
                                    <div className="font-extrabold text-slate-900 mt-0.5">
                                        {[viewModal.subject.track, viewModal.subject.strand || viewModal.subject.cluster].filter(Boolean).join(' · ') || 'Core / All Tracks'}
                                    </div>
                                </div>
                            )}
                        </div>

                        {viewModal.subject.nc_equivalent && (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
                                <Award size={15} className="text-emerald-700" />
                                <span>TESDA NC Equivalent: {viewModal.subject.nc_equivalent}</span>
                            </div>
                        )}

                        {!viewModal.loading && Array.isArray(viewModal.subject.qualified_teachers) && (
                            <div className="p-3.5 rounded-xl border border-slate-200">
                                <div className="text-[10px] font-extrabold uppercase text-slate-500 mb-1.5">
                                    Qualified Teachers ({viewModal.subject.qualified_teachers.length})
                                </div>
                                {viewModal.subject.qualified_teachers.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5">
                                        {viewModal.subject.qualified_teachers.map((t) => (
                                            <span key={t.id} className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-900">
                                                {t.name} ({t.employee_id})
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <span className="text-slate-400 font-medium">No faculty currently qualified for this subject.</span>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </StandardModal>
        </div>
    );
}
