import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    BookOpen,
    Plus,
    Search,
    Eye,
    Edit3,
    Trash2,
    Filter,
    RotateCcw,
    AlertTriangle,
    Award,
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import { notify } from '../../components/notifications/notify';
import ConfirmationModal from '../../components/modals/ConfirmationModal';
import StandardModal from '../../components/modals/StandardModal';
import Pagination from '../../components/ui/Pagination';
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

export default function SubjectsMasterlistPage({ allSubjects = [], onRefreshGlobalSubjects }) {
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

    // View & Delete Modals
    const [viewModal, setViewModal] = useState({ isOpen: false, subject: null, loading: false });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, subject: null, loading: false });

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

    return (
        <div className="space-y-6">
            {/* ── Header Banner ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                        <BookOpen size={12} />
                        <span>Academic Management &bull; DepEd Grades 7–12 Curriculum</span>
                    </div>
                    <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight m-0">
                        Subject Management
                    </h1>
                    <p className="text-xs text-slate-500 mt-1 mb-0">
                        Centralized DepEd MATATAG (Grades 7–10) and Senior High School (Grades 11–12) curriculum masterlist.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer border-0"
                    >
                        <Plus size={15} />
                        <span>Add Subject</span>
                    </button>
                </div>
            </div>

            {/* ── Search & Filter Controls ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        <Filter size={14} className="text-emerald-600" />
                        <span>Refine Subject Masterlist</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] normal-case font-extrabold">
                            {meta.total} subject{meta.total === 1 ? '' : 's'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer transition-colors"
                    >
                        <RotateCcw size={13} />
                        <span>Reset Filters</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="relative">
                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search subject name, code, or learning area..."
                            className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                        />
                    </div>

                    <select
                        value={gradeFilter}
                        onChange={(e) => {
                            const val = e.target.value;
                            setGradeFilter(val);
                            if (val && Number(val) <= 10) {
                                setTrackFilter('');
                                setStrandFilter('');
                            }
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                    >
                        <option value="">All Grade Levels (Grades 7–12)</option>
                        {ALL_GRADES.map((g) => (
                            <option key={g} value={g}>
                                Grade {g} ({g <= 10 ? 'JHS · MATATAG' : 'SHS'})
                            </option>
                        ))}
                    </select>

                    <select
                        value={keyStageFilter}
                        onChange={(e) => {
                            const val = e.target.value;
                            setKeyStageFilter(val);
                            if (val === 'Key Stage 3') {
                                setTrackFilter('');
                                setStrandFilter('');
                            }
                            setPage(1);
                        }}
                        className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                    >
                        <option value="">All Key Stages</option>
                        {KEY_STAGES.map((ks) => (
                            <option key={ks.value} value={ks.value}>{ks.label}</option>
                        ))}
                    </select>

                    <select
                        value={learningAreaFilter}
                        onChange={(e) => { setLearningAreaFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                    >
                        <option value="">All Learning Areas</option>
                        {(filterOptions.learning_areas || []).map((la) => (
                            <option key={la} value={la}>{la}</option>
                        ))}
                    </select>

                    <select
                        value={typeFilter}
                        onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                        className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                    >
                        <option value="">All Subject Types</option>
                        {(keyStageFilter === 'Key Stage 3' || (gradeFilter && Number(gradeFilter) <= 10)
                            ? JHS_SUBJECT_TYPES
                            : [...JHS_SUBJECT_TYPES, ...SHS_SUBJECT_TYPES.filter((t) => !JHS_SUBJECT_TYPES.includes(t))]
                        ).map((st) => (
                            <option key={st} value={st}>{st}</option>
                        ))}
                    </select>

                    {(isShsFilterActive || (!keyStageFilter && !gradeFilter)) && (
                        <div className="grid grid-cols-2 gap-2">
                            <select
                                value={trackFilter}
                                onChange={(e) => { setTrackFilter(e.target.value); setPage(1); }}
                                className="px-2.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                            >
                                <option value="">SHS Track: All</option>
                                {(filterOptions.tracks?.length ? filterOptions.tracks : SHS_TRACKS).map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>

                            <select
                                value={strandFilter}
                                onChange={(e) => { setStrandFilter(e.target.value); setPage(1); }}
                                className="px-2.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600 transition-all"
                            >
                                <option value="">Strand: All</option>
                                {(filterOptions.strands?.length ? filterOptions.strands : SHS_STRANDS).map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Paginated Subject Table (Section 5.C: Max 10 per page, no status column) ── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                {loading ? (
                    <div className="p-12">
                        <LoadingSpinner text="Loading DepEd Grades 7–12 subjects..." />
                    </div>
                ) : rows.length === 0 ? (
                    <div className="p-12 text-center">
                        <BookOpen size={36} className="mx-auto text-emerald-300 mb-3" />
                        <h3 className="text-base font-extrabold text-slate-900 m-0">No Subjects Matched</h3>
                        <p className="text-xs text-slate-500 mt-1 mb-4">
                            Adjust your filters or click Add Subject to register a DepEd Grades 7–12 subject.
                        </p>
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            Reset Filters
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                                        <th className="py-3.5 px-4">Subject Code</th>
                                        <th className="py-3.5 px-4">Subject Name</th>
                                        <th className="py-3.5 px-4">Grade Level</th>
                                        <th className="py-3.5 px-4">Key Stage</th>
                                        <th className="py-3.5 px-4">Learning Area</th>
                                        <th className="py-3.5 px-4">Subject Type</th>
                                        <th className="py-3.5 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {rows.map((subj) => {
                                        const isShs = subj.education_level === 'Senior High' || Number(subj.grade_level) >= 11;
                                        const keyStageLabel = subj.key_stage || (isShs ? 'Key Stage 4' : 'Key Stage 3');
                                        const currClass = CURRICULUM_BADGES[subj.curriculum_version] || 'bg-slate-100 text-slate-700 border-slate-200';
                                        const shsTrackStrand = [subj.track, subj.strand || subj.cluster].filter(Boolean).join(' · ');

                                        return (
                                            <tr key={subj.id} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="py-3.5 px-4 align-top">
                                                    <div className="font-mono font-extrabold text-slate-900 whitespace-nowrap">
                                                        {subj.code || '—'}
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-top min-w-[230px]">
                                                    <div className="font-bold text-slate-900 leading-snug">
                                                        {subj.name}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${currClass}`}>
                                                            {subj.curriculum_version}
                                                        </span>
                                                        {subj.nc_equivalent && (
                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                                                                <Award size={10} />
                                                                <span>{subj.nc_equivalent}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                        {formatGradeList(subj)}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                                    <div className="font-bold text-slate-800">{keyStageLabel}</div>
                                                    <div className="text-[11px] text-slate-400">
                                                        {isShs ? 'Senior High (SHS)' : 'Junior High (JHS)'}
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-top max-w-[190px] text-slate-700 font-semibold">
                                                    <span className="line-clamp-2">
                                                        {subj.learning_area || subj.cluster || subj.name}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                                    <div className="font-bold text-slate-800">
                                                        {subj.subject_type || 'Learning Area'}
                                                    </div>
                                                    {isShs && shsTrackStrand && (
                                                        <div className="text-[11px] text-teal-700 font-semibold mt-0.5">
                                                            {shsTrackStrand}
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openViewModal(subj)}
                                                            title="View subject details"
                                                            className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-0 bg-transparent cursor-pointer transition-colors"
                                                        >
                                                            <Eye size={15} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(subj)}
                                                            title="Edit subject"
                                                            className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-0 bg-transparent cursor-pointer transition-colors"
                                                        >
                                                            <Edit3 size={15} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => requestDeleteSubject(subj)}
                                                            title="Delete subject"
                                                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border-0 bg-transparent cursor-pointer transition-colors"
                                                        >
                                                            <Trash2 size={15} />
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
                                currentPage={meta.current_page}
                                totalItems={meta.total}
                                pageSize={meta.per_page || 10}
                                onPageChange={(p) => setPage(p)}
                            />
                        </div>
                    </>
                )}
            </div>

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

            {/* ── Add / Edit Subject Standard Modal (Section 4.A & 4.B) ── */}
            <StandardModal
                isOpen={formModal.isOpen}
                onClose={() => !submitting && setFormModal({ isOpen: false, mode: 'create', subject: null })}
                disableClose={submitting}
                title={formModal.mode === 'create' ? 'Add DepEd Subject (Grades 7–12)' : `Edit Subject — ${formModal.subject?.code || formModal.subject?.name}`}
                subtitle={formIsShs ? 'Key Stage 4 · Senior High School (Grades 11–12)' : 'Key Stage 3 · Junior High School MATATAG Curriculum (Grades 7–10)'}
                icon={BookOpen}
                maxWidthClass="max-w-3xl"
                footer={(
                    <div className="flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setFormModal({ isOpen: false, mode: 'create', subject: null })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="subjectMasterlistForm"
                            disabled={submitting}
                            className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer disabled:opacity-50"
                        >
                            {submitting ? 'Saving Subject...' : formModal.mode === 'create' ? 'Add Subject' : 'Save Changes'}
                        </button>
                    </div>
                )}
            >
                <form id="subjectMasterlistForm" onSubmit={handleSaveForm} className="space-y-5">
                    {formError && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2">
                            <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                            <span>{formError}</span>
                        </div>
                    )}

                    {/* 1. Education Level & Key Stage (Distinguishes JHS MATATAG vs SHS) */}
                    <div>
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2.5">
                            1. Key Stage &amp; Grade Scope (Grades 7–12 Only)
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                            <button
                                type="button"
                                onClick={() => handleStageSwitchInForm('Junior High')}
                                className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all ${
                                    !formIsShs
                                        ? 'border-emerald-600 bg-emerald-50/60'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                                <div className="text-xs font-extrabold text-emerald-800">
                                    Junior High School (Key Stage 3)
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                    Grades 7–10 &bull; DepEd MATATAG Curriculum
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleStageSwitchInForm('Senior High')}
                                className={`p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all ${
                                    formIsShs
                                        ? 'border-teal-600 bg-teal-50/60'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                                <div className="text-xs font-extrabold text-teal-800">
                                    Senior High School (Key Stage 4)
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                    Grades 11–12 &bull; Official DepEd SHS Curriculum
                                </div>
                            </button>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                            <div>
                                <span className="block text-xs font-bold text-slate-700 mb-2">
                                    Applicable Grade Levels *
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    {(formIsShs ? SHS_GRADES : JHS_GRADES).map((g) => {
                                        const selected = formData.grade_levels.includes(g);
                                        return (
                                            <button
                                                key={g}
                                                type="button"
                                                onClick={() => handleToggleFormGrade(g)}
                                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                                    selected
                                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                                }`}
                                            >
                                                Grade {g}
                                            </button>
                                        );
                                    })}
                                </div>
                                {fieldErrors.grade_levels?.[0] && (
                                    <p className="text-[11px] font-semibold text-rose-600 mt-1.5 mb-0">{fieldErrors.grade_levels[0]}</p>
                                )}
                            </div>

                            {formIsShs && formData.grade_levels.some((g) => g >= 11) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                                    {formData.grade_levels.filter((g) => g >= 11).map((g) => (
                                        <div key={g} className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200">
                                            <span className="text-xs font-bold text-slate-700">Grade {g} Semester:</span>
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
                                                className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1"
                                            >
                                                <option value="">Full Year / Both</option>
                                                <option value="1st Semester">1st Semester</option>
                                                <option value="2nd Semester">2nd Semester</option>
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 2. Subject Information */}
                    <div>
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                            2. Subject Details
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Subject Code (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={formData.code}
                                    onChange={(e) => {
                                        setFormData({ ...formData, code: e.target.value });
                                        if (fieldErrors.code) setFieldErrors((p) => ({ ...p, code: null }));
                                    }}
                                    placeholder={formIsShs ? 'e.g. SSHS-CORE-006' : 'e.g. JHS-TLE-ICT'}
                                    className={`w-full px-3.5 py-2 text-xs font-mono bg-slate-50 border rounded-xl outline-none focus:bg-white focus:border-emerald-600 ${
                                        fieldErrors.code ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                                    }`}
                                />
                                {fieldErrors.code?.[0] && (
                                    <p className="text-[11px] font-semibold text-rose-600 mt-1 mb-0">{fieldErrors.code[0]}</p>
                                )}
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Subject Name *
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
                                    className={`w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border rounded-xl outline-none focus:bg-white focus:border-emerald-600 ${
                                        fieldErrors.name ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                                    }`}
                                />
                                {fieldErrors.name?.[0] && (
                                    <p className="text-[11px] font-semibold text-rose-600 mt-1 mb-0">{fieldErrors.name[0]}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Learning Area *
                                </label>
                                <input
                                    type="text"
                                    required
                                    list="deped-learning-areas"
                                    value={formData.learning_area}
                                    onChange={(e) => setFormData({ ...formData, learning_area: e.target.value })}
                                    placeholder={formIsShs ? 'e.g. STEM or Core' : 'e.g. Mathematics'}
                                    className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                />
                                <datalist id="deped-learning-areas">
                                    {JHS_LEARNING_AREAS.map((la) => (
                                        <option key={la} value={la} />
                                    ))}
                                </datalist>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Subject Type *
                                </label>
                                <select
                                    value={formData.subject_type}
                                    onChange={(e) => setFormData({ ...formData, subject_type: e.target.value })}
                                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                >
                                    {(formIsShs ? SHS_SUBJECT_TYPES : JHS_SUBJECT_TYPES).map((st) => (
                                        <option key={st} value={st}>{st}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Weekly Hours
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={12}
                                    value={formData.weekly_hours}
                                    onChange={(e) => setFormData({ ...formData, weekly_hours: e.target.value })}
                                    className="w-full px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                />
                            </div>
                        </div>

                        <div className="mt-3">
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Subject Description (Optional)
                            </label>
                            <textarea
                                rows={2}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Curriculum notes or competencies..."
                                className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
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
