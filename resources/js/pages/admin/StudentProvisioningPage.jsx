import React, { useState, useEffect, useMemo } from 'react';
import {
    GraduationCap,
    UserCheck,
    ShieldCheck,
    Plus,
    Search,
    Copy,
    Check,
    AlertCircle,
    CheckCircle2,
    Key,
    RefreshCw,
    ShieldAlert,
    X,
    School,
    Mail,
    CalendarCheck,
    ArrowRightLeft,
    Edit3,
    Clock,
    MapPin,
    User,
    CheckCircle,
    BookOpen,
    Award,
    ArrowLeft,
    Settings,
    Printer,
    Users,
    ChevronLeft,
    ChevronRight,
    Sparkles,
    Trash2,
    Building2,
    SlidersHorizontal,
    Info,
    UserPlus,
    MoreHorizontal,
    ArrowRight,
    Download
} from 'lucide-react';
import { srnhsApi } from '../../api/endpoints';
import Badge from '../../components/Badge';
import { notify } from '../../components/notifications/notify';
import DynamicKanbanTimetable, { formatTime12h, timeToMinutes, isTeacherAuthorizedForGrade } from '../../components/schedules/DynamicKanbanTimetable';
import WeeklyTimetableGrid from '../../components/schedules/WeeklyTimetableGrid';
import AddClassPeriodDrawer from '../../components/schedules/AddClassPeriodDrawer';
import CreateClassroomWizard from '../../components/schedules/CreateClassroomWizard';
import ClassroomDetailsModal from '../../components/schedules/ClassroomDetailsModal';
import StandardModal from '../../components/modals/StandardModal';
import ConfirmationModal from '../../components/modals/ConfirmationModal';
import { getEnrollmentStatusMeta, getStudentEnrollmentStatus } from '../../utils/enrollmentStatus';
import { emailsMatch, getEmailTypoSuggestion } from '../../utils/emailValidation';

// DepEd K-12 Senior High School Curriculum Tracks & Strands
const ACADEMIC_TRACKS = [
    { label: 'Junior High School (Grades 7–10)', value: 'Junior High School' },
    { label: 'Academic Track (SHS)', value: 'Academic Track' },
    { label: 'TVL Track (Technical-Vocational-Livelihood)', value: 'TVL Track' },
];

const STRANDS_BY_TRACK = {
    'Academic Track': [
        { code: 'STEM', name: 'STEM - Science, Technology, Engineering, & Math' },
        { code: 'HUMSS', name: 'HUMSS - Humanities & Social Sciences' },
        { code: 'ABM', name: 'ABM - Accountancy, Business, & Management' },
        { code: 'GAS', name: 'GAS - General Academic Strand' },
    ],
    'TVL Track': [
        { code: 'TVL-ICT', name: 'TVL-ICT - Information & Communications Tech' },
        { code: 'TVL-HE', name: 'TVL-HE - Home Economics' },
        { code: 'TVL-IA', name: 'TVL-IA - Industrial Arts' },
    ],
    'Junior High School': [
        { code: 'JHS General', name: 'Junior High General Curriculum' },
    ]
};

export const getStrandBadge = (strand) => {
    switch (strand) {
        case 'STEM':
            return { bg: '#ECFDF5', border: '#A7F3D0', color: '#047857', label: 'STEM' };
        case 'HUMSS':
            return { bg: '#EEF2FF', border: '#C7D2FE', color: '#4338CA', label: 'HUMSS' };
        case 'ABM':
            return { bg: '#FFFBEB', border: '#FDE68A', color: '#B45309', label: 'ABM' };
        case 'GAS':
            return { bg: '#F0F9FF', border: '#BAE6FD', color: '#0369A1', label: 'GAS' };
        case 'TVL-ICT':
            return { bg: '#ECFEFF', border: '#A5F3FC', color: '#0E7490', label: 'TVL-ICT' };
        case 'TVL-HE':
            return { bg: '#FDF2F8', border: '#FBCFE8', color: '#BE185D', label: 'TVL-HE' };
        case 'TVL-IA':
            return { bg: '#FFF7ED', border: '#FED7AA', color: '#C2410C', label: 'TVL-IA' };
        default:
            return { bg: '#F1F5F9', border: '#CBD5E1', color: '#334155', label: strand || 'JHS General' };
    }
};

export default function StudentProvisioningPage({
    classes: initialClasses = [],
    teachers = [],
    subjects = [],
    schedules = [],
    pageMode = 'classrooms', // 'students' | 'classrooms' | 'schedules'
    isSubAdmin = false,
    selectedClassroomId = null,
    onSelectClassroom,
    onNavigate,
    onRefreshData,
}) {
    // Local synchronized classes state
    const [classes, setClasses] = useState(initialClasses);
    useEffect(() => {
        setClasses(initialClasses);
    }, [initialClasses]);

    // Active Classroom ID (supports both URL route prop and internal fallback)
    const [internalClassroomId, setInternalClassroomId] = useState(selectedClassroomId);
    useEffect(() => {
        setInternalClassroomId(selectedClassroomId);
    }, [selectedClassroomId]);

    const activeClassroomId = selectedClassroomId !== undefined ? selectedClassroomId : internalClassroomId;

    const navigateToClassroom = (id, initialTab = 'students') => {
        setClassroomWorkspaceTab(initialTab);
        setClassroomSearch('');
        if (onSelectClassroom) {
            onSelectClassroom(id);
        } else {
            setInternalClassroomId(id);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Directory View State (View A: Compact Room Cards Grid | All Enrolled Students + 3-Step Creation Wizard Modal)
    const [directoryMode, setDirectoryMode] = useState(
        pageMode === 'students' ? 'all-students' : 'classrooms'
    ); // 'classrooms' | 'all-students'
    const [isWizardOpen, setIsWizardOpen] = useState(false);
    const [selectedDetailsClassroom, setSelectedDetailsClassroom] = useState(null);
    const [gradeGroupFilter, setGradeGroupFilter] = useState('all'); // 'all' | 'jhs' | 'shs'
    const [classroomGridSearch, setClassroomGridSearch] = useState('');
    const [inspectClassroom, setInspectClassroom] = useState(null);
    const [classroomPage, setClassroomPage] = useState(1);
    const CLASSROOM_PAGE_SIZE = 9; // 3 columns x 3 rows per page

    // Dedicated Classroom Page State (View B)
    const [classroomWorkspaceTab, setClassroomWorkspaceTab] = useState(
        pageMode === 'schedules' ? 'timetable' : 'students'
    ); // 'students' | 'timetable' | 'settings'

    useEffect(() => {
        if (pageMode === 'students') {
            setDirectoryMode('all-students');
            if (activeClassroomId) {
                setInternalClassroomId(null);
            }
        } else if (pageMode === 'classrooms') {
            setDirectoryMode('classrooms');
            if (classroomWorkspaceTab === 'timetable' && !selectedClassroomId) {
                setClassroomWorkspaceTab('students');
            }
        } else if (pageMode === 'schedules') {
            setClassroomWorkspaceTab('timetable');
            if (!activeClassroomId && classes.length > 0) {
                setInternalClassroomId(classes[0].id);
            }
        }
    }, [pageMode, classes.length]);
    const [classroomDetail, setClassroomDetail] = useState(null);
    const [loadingClassroomDetail, setLoadingClassroomDetail] = useState(false);
    const [classroomSearch, setClassroomSearch] = useState('');

    // Classroom Settings Form State (inside Dedicated Classroom Page)
    const [settingsForm, setSettingsForm] = useState({
        name: '',
        section: '',
        grade_level: 7,
        track: 'Junior High School',
        strand: 'JHS General',
        room: '',
        adviser_id: '',
        max_capacity: 45,
        shift: 'Whole Day Shift',
    });
    const [savingSettings, setSavingSettings] = useState(false);

    // Students List & Global Stats State
    const [students, setStudents] = useState([]);
    const [stats, setStats] = useState({
        total_students: 0,
        active_accounts: 0,
        suspended_accounts: 0,
        sections_covered: 0,
        senior_high_students: 0,
    });
    const [loading, setLoading] = useState(true);

    // Master Student List Filters & Figma Master-Detail / Drawer State
    const [search, setSearch] = useState('');
    const [classFilter, setClassFilter] = useState('all');
    const [strandFilter, setStrandFilter] = useState('all');
    const [selectedStudentId, setSelectedStudentId] = useState(null);
    const [selectedClassPreviewId, setSelectedClassPreviewId] = useState(null);
    const [studentGradeFilter, setStudentGradeFilter] = useState('all');
    const [studentStatusFilter, setStudentStatusFilter] = useState('all');
    const [showStudentFilters, setShowStudentFilters] = useState(false);
    const [showClassFilters, setShowClassFilters] = useState(false);
    const [studentMoreMenuOpen, setStudentMoreMenuOpen] = useState(false);
    const [workspaceStudentMenuId, setWorkspaceStudentMenuId] = useState(null);
    const [showAdviserSelect, setShowAdviserSelect] = useState(false);
    const [periodDrawer, setPeriodDrawer] = useState({ isOpen: false, editingSlot: null });

    // Student Action Modals
    const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
    const [registerDrawerMode, setRegisterDrawerMode] = useState('new'); // 'existing' | 'new'
    const [unassignedStudents, setUnassignedStudents] = useState([]);
    const [loadingUnassigned, setLoadingUnassigned] = useState(false);
    const [existingStudentSearch, setExistingStudentSearch] = useState('');
    const [selectedExistingStudentIds, setSelectedExistingStudentIds] = useState([]);
    const [enrollingExisting, setEnrollingExisting] = useState(false);
    const [verifyStepOpen, setVerifyStepOpen] = useState(false);
    const [verifyConfirmed, setVerifyConfirmed] = useState(false);
    const [confirmStudentEmail, setConfirmStudentEmail] = useState('');
    const [credentialsModal, setCredentialsModal] = useState({
        isOpen: false,
        data: null,
        copied: false
    });
    const [transferModal, setTransferModal] = useState({
        isOpen: false,
        student: null,
        newClassId: ''
    });
    const [schedulePreviewModal, setSchedulePreviewModal] = useState({
        isOpen: false,
        student: null,
        classInfo: null,
        schedules: [],
        loading: false
    });
    const [editModal, setEditModal] = useState({
        isOpen: false,
        student: null,
        name: '',
        lrn: '',
        email: '',
        strand: '',
        account_status: 'active'
    });

    const generateInitialPassword = () => `SRNHS-${new Date().getFullYear()}!${Math.floor(100 + Math.random() * 900)}`;

    const firstClass = classes[0];
    const initialFormState = {
        lrn: '',
        name: '',
        email: '',
        school_class_id: firstClass?.id || '',
        track: firstClass?.track || (firstClass?.grade_level >= 11 ? 'Academic Track' : 'Junior High School'),
        strand: firstClass?.strand || (firstClass?.grade_level >= 11 ? 'STEM' : 'JHS General'),
        document_type: 'Certificate of Registration (COR)',
        document_reference: '',
        custom_temp_password: ''
    };
    const [formData, setFormData] = useState(initialFormState);
    const [duplicateCheck, setDuplicateCheck] = useState({
        isChecking: false,
        hasChecked: false,
        exists: false,
        message: '',
        conflictField: null,
        existingStudent: null
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState(null);
    const [confirmAction, setConfirmAction] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmLabel: 'Confirm',
        confirmVariant: 'danger',
        isLoading: false,
        onConfirm: null,
    });

    // Refresh classes & students helper
    const refreshClassesAndStudents = async () => {
        try {
            const [clsData] = await Promise.all([
                srnhsApi.getClasses(),
                fetchStudents(),
            ]);
            if (Array.isArray(clsData)) {
                setClasses(clsData);
            }
            if (onRefreshData) {
                onRefreshData();
            }
        } catch (err) {
            console.error('Error refreshing classes:', err);
        }
    };

    // Fetch students list
    const fetchStudents = async () => {
        setLoading(true);
        try {
            const params = {};
            if (search) params.search = search;
            if (classFilter !== 'all') params.school_class_id = classFilter;
            if (strandFilter !== 'all') params.strand = strandFilter;

            const res = await srnhsApi.getStudents(params);
            setStudents(res.data || []);
            if (res.stats) setStats(res.stats);
        } catch (err) {
            notify.error('Failed to load students', err.message || 'Unable to fetch student records.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchStudents();
        }, 200);
        return () => clearTimeout(timer);
    }, [search, classFilter, strandFilter]);

    // Fetch Detailed Classroom Data when viewing a Dedicated Classroom Page
    const fetchActiveClassroomDetail = async (id) => {
        if (!id) {
            setClassroomDetail(null);
            return;
        }
        setLoadingClassroomDetail(true);
        try {
            const detail = await srnhsApi.getClassDetails(id);
            setClassroomDetail(detail);
            if (detail) {
                const isShs = detail.grade_level >= 11;
                setSettingsForm({
                    name: detail.name || '',
                    section: detail.section || detail.name || '',
                    grade_level: detail.grade_level || 7,
                    track: detail.track || (isShs ? 'Academic Track' : 'Junior High School'),
                    strand: detail.strand || (isShs ? 'STEM' : 'JHS General'),
                    room: detail.room || '',
                    adviser_id: detail.adviser_id ? String(detail.adviser_id) : '',
                    max_capacity: detail.max_capacity || 45,
                    shift: detail.shift || 'Whole Day Shift',
                });
            }
        } catch (err) {
            // Fallback to local class object if API fails
            const fallback = classes.find(c => c.id === parseInt(id, 10));
            if (fallback) {
                setClassroomDetail(fallback);
                const isShs = fallback.grade_level >= 11;
                setSettingsForm({
                    name: fallback.name || '',
                    section: fallback.section || fallback.name || '',
                    grade_level: fallback.grade_level || 7,
                    track: fallback.track || (isShs ? 'Academic Track' : 'Junior High School'),
                    strand: fallback.strand || (isShs ? 'STEM' : 'JHS General'),
                    room: fallback.room || '',
                    adviser_id: fallback.adviser_id ? String(fallback.adviser_id) : '',
                    max_capacity: fallback.max_capacity || 45,
                    shift: fallback.shift || 'Whole Day Shift',
                });
            }
        } finally {
            setLoadingClassroomDetail(false);
        }
    };

    useEffect(() => {
        if (activeClassroomId) {
            fetchActiveClassroomDetail(activeClassroomId);
        } else {
            setClassroomDetail(null);
        }
    }, [activeClassroomId]);

    // Active classroom merged object
    const activeClassroom = useMemo(() => {
        if (!activeClassroomId) return null;
        const fromList = classes.find(c => c.id === parseInt(activeClassroomId, 10));
        return classroomDetail || fromList || null;
    }, [activeClassroomId, classroomDetail, classes]);

    // Students enrolled in the currently opened Dedicated Classroom Page
    const activeClassroomStudents = useMemo(() => {
        if (!activeClassroomId) return [];
        const targetId = parseInt(activeClassroomId, 10);
        const list = students.filter(s => parseInt(s.school_class_id, 10) === targetId);
        const source = list.length > 0 ? list : (classroomDetail?.students || []);
        if (!classroomSearch.trim()) return source;
        const q = classroomSearch.toLowerCase();
        return source.filter(s =>
            (s.name && s.name.toLowerCase().includes(q)) ||
            (s.lrn && s.lrn.toLowerCase().includes(q)) ||
            (s.email && s.email.toLowerCase().includes(q)) ||
            (s.strand && s.strand.toLowerCase().includes(q))
        );
    }, [activeClassroomId, students, classroomDetail, classroomSearch]);

    // Schedules for the currently opened Dedicated Classroom Page
    const activeClassroomSchedules = useMemo(() => {
        if (!activeClassroomId) return [];
        const targetId = parseInt(activeClassroomId, 10);
        if (classroomDetail?.schedules && classroomDetail.schedules.length > 0) {
            return classroomDetail.schedules;
        }
        return schedules.filter(s => parseInt(s.school_class_id, 10) === targetId);
    }, [activeClassroomId, classroomDetail, schedules]);

    // Filtered classrooms for View A Directory Grid
    const filteredClassrooms = useMemo(() => {
        return classes.filter(c => {
            if (gradeGroupFilter === 'jhs' && c.grade_level >= 11) return false;
            if (gradeGroupFilter === 'shs' && c.grade_level < 11) return false;
            if (classroomGridSearch.trim()) {
                const q = classroomGridSearch.toLowerCase();
                const matchName = c.name?.toLowerCase().includes(q);
                const matchSection = c.section?.toLowerCase().includes(q);
                const matchGrade = c.grade_level && `grade ${c.grade_level}`.includes(q);
                const matchRoom = c.room?.toLowerCase().includes(q);
                const matchStrand = c.strand?.toLowerCase().includes(q);
                const matchAdviser = c.adviser?.name?.toLowerCase().includes(q);
                if (!matchName && !matchSection && !matchGrade && !matchRoom && !matchStrand && !matchAdviser) return false;
            }
            return true;
        });
    }, [classes, gradeGroupFilter, classroomGridSearch]);

    // Reset pagination when grade filter or search query changes
    useEffect(() => {
        setClassroomPage(1);
    }, [gradeGroupFilter, classroomGridSearch]);

    // 9 Classrooms per page (3 columns x 3 rows)
    const paginatedClassrooms = useMemo(() => {
        const start = (classroomPage - 1) * CLASSROOM_PAGE_SIZE;
        return filteredClassrooms.slice(start, start + CLASSROOM_PAGE_SIZE);
    }, [filteredClassrooms, classroomPage]);

    // Total remaining seats across all classrooms
    const totalAvailableSeats = useMemo(() => {
        return classes.reduce((acc, c) => {
            const enrolled = c.students_count ?? (c.students ? c.students.length : 0);
            const maxCap = c.max_capacity || 45;
            return acc + Math.max(0, maxCap - enrolled);
        }, 0);
    }, [classes]);

    // Save Classroom Settings Handler
    const handleSaveClassroomSettings = async (e) => {
        e.preventDefault();
        if (!activeClassroom) return;
        setSavingSettings(true);
        try {
            const payload = {
                name: settingsForm.name.trim(),
                section: settingsForm.section.trim() || settingsForm.name.trim(),
                grade_level: parseInt(settingsForm.grade_level, 10),
                track: settingsForm.track,
                strand: settingsForm.strand,
                room: settingsForm.room.trim() || null,
                adviser_id: settingsForm.adviser_id ? parseInt(settingsForm.adviser_id, 10) : null,
                max_capacity: parseInt(settingsForm.max_capacity, 10) || 45,
                shift: settingsForm.shift || 'Whole Day Shift',
            };

            const res = await srnhsApi.updateClass(activeClassroom.id, payload);
            notify.saveSuccess(
                'Classroom Settings Saved',
                `Configuration for ${payload.name} has been updated and synced to all enrolled students.`
            );
            if (res.data) {
                setClassroomDetail(prev => ({ ...prev, ...res.data }));
            }
            await fetchActiveClassroomDetail(activeClassroom.id);
            await refreshClassesAndStudents();
        } catch (err) {
            const msg = err.response?.data?.message || err.message;
            notify.error('Update Failed', msg || 'Unable to save classroom settings.');
        } finally {
            setSavingSettings(false);
        }
    };

    // Delete Empty Classroom Handler
    const handleDeleteClassroom = async () => {
        if (!activeClassroom) return;
        const enrolledCount = activeClassroomStudents.length;
        if (enrolledCount > 0) {
            notify.error(
                'Cannot Delete Active Classroom',
                `Transfer or remove the ${enrolledCount} enrolled student(s) before deleting this classroom.`
            );
            return;
        }
        setConfirmAction({
            isOpen: true,
            title: 'Remove Classroom?',
            message: `Are you sure you want to permanently remove "${activeClassroom.name}"? This cannot be undone.`,
            confirmLabel: 'Remove Classroom',
            confirmVariant: 'danger',
            isLoading: false,
            onConfirm: async () => {
                setConfirmAction(prev => ({ ...prev, isLoading: true }));
                try {
                    await srnhsApi.deleteClass(activeClassroom.id);
                    notify.deleteSuccess('Classroom Removed', `${activeClassroom.name} has been deleted.`);
                    setConfirmAction(prev => ({ ...prev, isOpen: false, isLoading: false }));
                    navigateToClassroom(null);
                    await refreshClassesAndStudents();
                } catch (err) {
                    notify.error('Deletion Failed', err.message || 'Unable to delete classroom.');
                    setConfirmAction(prev => ({ ...prev, isLoading: false }));
                }
            },
        });
    };

    // Handle Class Selection Change in Student Registration Modal
    const handleClassChange = (newClassId) => {
        const selClass = classes.find(c => c.id === parseInt(newClassId, 10));
        let track = selClass?.track;
        let strand = selClass?.strand;

        if (!track) {
            if (selClass && selClass.grade_level >= 11) {
                track = 'Academic Track';
                strand = 'STEM';
            } else {
                track = 'Junior High School';
                strand = 'JHS General';
            }
        }

        setFormData(prev => ({
            ...prev,
            school_class_id: newClassId,
            track: track || 'Junior High School',
            strand: strand || (track === 'Academic Track' ? 'STEM' : 'JHS General')
        }));
    };

    const handleTrackChange = (newTrack) => {
        const matchingStrands = STRANDS_BY_TRACK[newTrack] || STRANDS_BY_TRACK['Academic Track'];
        const firstStrand = matchingStrands[0]?.code || '';
        setFormData(prev => ({
            ...prev,
            track: newTrack,
            strand: firstStrand
        }));
    };

    // Live Duplicate Checking Debounce
    useEffect(() => {
        if (!isRegisterModalOpen) return;
        if (!formData.lrn.trim() && !formData.email.trim()) {
            setDuplicateCheck({ isChecking: false, hasChecked: false, exists: false, message: '', conflictField: null, existingStudent: null });
            return;
        }

        const timer = setTimeout(async () => {
            setDuplicateCheck(prev => ({ ...prev, isChecking: true }));
            try {
                const res = await srnhsApi.checkStudentDuplicate({
                    lrn: formData.lrn.trim(),
                    email: formData.email.trim()
                });
                setDuplicateCheck({
                    isChecking: false,
                    hasChecked: true,
                    exists: res.exists,
                    message: res.message,
                    conflictField: res.conflict_field,
                    existingStudent: res.existing_student || null
                });
            } catch (err) {
                setDuplicateCheck(prev => ({ ...prev, isChecking: false }));
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [formData.lrn, formData.email, isRegisterModalOpen]);

    // Handle Student Registration Submit
    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        setFormError(null);

        if (duplicateCheck.exists) {
            setFormError('Cannot enroll student: A student with matching LRN or Email already exists.');
            return;
        }

        if (!emailsMatch(formData.email, confirmStudentEmail)) {
            setFormError('Student email and Confirm email do not match.');
            return;
        }

        // Sub-Admin typo-prevention verification step before saving a new student
        if (isSubAdmin && !verifyStepOpen) {
            setVerifyConfirmed(false);
            setVerifyStepOpen(true);
            return;
        }
        if (isSubAdmin && !verifyConfirmed) {
            setFormError('Please confirm that you have verified the student details before saving.');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await srnhsApi.provisionStudent(formData);

            notify.createSuccess(
                'Student Created',
                `${formData.name} is saved and ready for portal login.`
            );

            setIsRegisterModalOpen(false);
            setVerifyStepOpen(false);
            setVerifyConfirmed(false);
            setConfirmStudentEmail('');
            setFormData(initialFormState);
            setDuplicateCheck({ isChecking: false, hasChecked: false, exists: false, message: '', conflictField: null, existingStudent: null });

            if (res.credentials) {
                setCredentialsModal({
                    isOpen: true,
                    data: res.credentials,
                    copied: false
                });
            }

            await refreshClassesAndStudents();
            if (activeClassroomId) {
                await fetchActiveClassroomDetail(activeClassroomId);
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.message;
            setFormError(msg || 'Failed to enroll student. Please verify input fields.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Handle Reset Temporary Password
    const handleResetPassword = (student) => {
        setConfirmAction({
            isOpen: true,
            title: 'Reset Student Password?',
            message: `Generate new temporary credentials for ${student.name}? The student will be prompted to change their password on next sign in.`,
            confirmLabel: 'Reset Credentials',
            confirmVariant: 'primary',
            isLoading: false,
            onConfirm: async () => {
                setConfirmAction(prev => ({ ...prev, isLoading: true }));
                try {
                    const res = await srnhsApi.resetStudentCredentials(student.id);
                    notify.saveSuccess('Credentials Reset', `New temporary password generated for ${student.name}.`);
                    setConfirmAction(prev => ({ ...prev, isOpen: false, isLoading: false }));
                    if (res.credentials) {
                        setCredentialsModal({
                            isOpen: true,
                            data: res.credentials,
                            copied: false
                        });
                    }
                    await fetchStudents();
                } catch (err) {
                    notify.error('Reset Failed', err.message || 'Unable to reset credentials.');
                    setConfirmAction(prev => ({ ...prev, isLoading: false }));
                }
            },
        });
    };

    // Transfer Student to a Different Classroom
    const handleOpenTransfer = (student) => {
        setTransferModal({
            isOpen: true,
            student,
            newClassId: student.school_class_id || (classes[0]?.id || '')
        });
    };

    const handleConfirmTransfer = async () => {
        if (!transferModal.student || !transferModal.newClassId) return;
        try {
            await srnhsApi.updateStudent(transferModal.student.id, {
                school_class_id: transferModal.newClassId
            });
            const targetClass = classes.find(c => c.id === parseInt(transferModal.newClassId, 10));
            notify.saveSuccess(
                'Classroom Transferred',
                `${transferModal.student.name} has been moved to ${targetClass?.name || 'new classroom'}. Timetable updated!`
            );
            setTransferModal({ isOpen: false, student: null, newClassId: '' });
            await refreshClassesAndStudents();
            if (activeClassroomId) {
                await fetchActiveClassroomDetail(activeClassroomId);
            }
        } catch (err) {
            notify.error('Transfer Failed', err.message || 'Unable to transfer student.');
        }
    };

    // View Live Schedule Preview for Student's Enrolled Classroom
    const handleOpenSchedulePreview = async (student) => {
        setSchedulePreviewModal({
            isOpen: true,
            student,
            classInfo: student.school_class || activeClassroom,
            schedules: [],
            loading: true
        });
        try {
            const res = await srnhsApi.getAdminStudentSchedule(student.id);
            setSchedulePreviewModal(prev => ({
                ...prev,
                schedules: res.schedules || [],
                classInfo: res.class_info || student.school_class || activeClassroom,
                loading: false
            }));
        } catch (err) {
            notify.error('Failed to load timetable', err.message || 'Unable to retrieve student class schedule.');
            setSchedulePreviewModal(prev => ({ ...prev, loading: false }));
        }
    };

    // Edit Student Details
    const handleOpenEdit = (student) => {
        setEditModal({
            isOpen: true,
            student,
            name: student.name || '',
            lrn: student.uuid || student.lrn || '',
            email: student.email || '',
            school_class_id: student.school_class_id || '',
            strand: student.strand || '',
            account_status: getStudentEnrollmentStatus(student)
        });
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editModal.student) return;
        try {
            await srnhsApi.updateStudent(editModal.student.id, {
                name: editModal.name,
                email: editModal.email,
                school_class_id: editModal.school_class_id ? parseInt(editModal.school_class_id, 10) : null,
                strand: editModal.strand,
                account_status: editModal.account_status
            });
            notify.saveSuccess('Student Updated', `Details for ${editModal.name} have been updated successfully.`);
            setEditModal({ isOpen: false, student: null, name: '', lrn: '', email: '', school_class_id: '', strand: '', account_status: 'active' });
            await refreshClassesAndStudents();
            if (activeClassroomId) {
                await fetchActiveClassroomDetail(activeClassroomId);
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.message;
            notify.error('Update Failed', msg || 'Unable to save student details.');
        }
    };

    // Delete Student Account
    const handleDeleteStudent = (student) => {
        setConfirmAction({
            isOpen: true,
            title: 'Delete Student Account?',
            message: `Are you sure you want to permanently delete ${student.name}'s student account (${student.uuid || student.lrn})? This action cannot be undone.`,
            confirmLabel: 'Delete Student',
            confirmVariant: 'danger',
            isLoading: false,
            onConfirm: async () => {
                setConfirmAction(prev => ({ ...prev, isLoading: true }));
                try {
                    await srnhsApi.deleteStudent(student.id);
                    notify.deleteSuccess('Student Deleted', `${student.name}'s account has been permanently removed.`);
                    setConfirmAction(prev => ({ ...prev, isOpen: false, isLoading: false }));
                    await refreshClassesAndStudents();
                    if (activeClassroomId) {
                        await fetchActiveClassroomDetail(activeClassroomId);
                    }
                } catch (err) {
                    notify.error('Deletion Failed', err.message || 'Unable to delete student account.');
                    setConfirmAction(prev => ({ ...prev, isLoading: false }));
                }
            },
        });
    };

    const handleCopyCredentials = () => {
        if (!credentialsModal.data) return;
        const strandText = credentialsModal.data.strand
            ? `Curriculum: ${credentialsModal.data.strand} (${credentialsModal.data.track || 'Senior High'})\n`
            : '';
        const text = `San Roque NHS Student Login Credentials\n--------------------------------\nStudent Name: ${credentialsModal.data.name}\nStudent UUID: ${credentialsModal.data.uuid || credentialsModal.data.lrn}\nAssigned Classroom: ${credentialsModal.data.class_name}\n${strandText}Login Email: ${credentialsModal.data.email}\nTemporary Password: ${credentialsModal.data.temporary_password}\nPortal URL: ${window.location.origin}/student/login\n\nNote: Your classroom timetable is automatically synced to your Student Dashboard.`;
        navigator.clipboard.writeText(text);
        setCredentialsModal(prev => ({ ...prev, copied: true }));
        setTimeout(() => setCredentialsModal(prev => ({ ...prev, copied: false })), 3000);
    };

    // Open Enroll Modal pre-locked to a specific Classroom
    const handleEnrollToSection = (sectionId, defaultMode = 'new') => {
        const tempPass = generateInitialPassword();
        const targetClass = classes.find(c => c.id === parseInt(sectionId, 10)) || activeClassroom;
        const isShs = targetClass?.grade_level >= 11;
        setFormData({
            ...initialFormState,
            school_class_id: sectionId || targetClass?.id || '',
            track: targetClass?.track || (isShs ? 'Academic Track' : 'Junior High School'),
            strand: targetClass?.strand || (isShs ? 'STEM' : 'JHS General'),
            custom_temp_password: tempPass
        });
        setFormError(null);
        setDuplicateCheck({ isChecking: false, hasChecked: false, exists: false, message: '', conflictField: null, existingStudent: null });
        setRegisterDrawerMode(defaultMode);
        setExistingStudentSearch('');
        setSelectedExistingStudentIds([]);
        setVerifyStepOpen(false);
        setVerifyConfirmed(false);
        setConfirmStudentEmail('');
        setIsRegisterModalOpen(true);
    };

    // Fetch unassigned students whenever the drawer is open on "Enroll existing" (supports pasting Student ID, name, or email)
    useEffect(() => {
        if (!isRegisterModalOpen || registerDrawerMode !== 'existing') return;
        let cancelled = false;
        const timer = setTimeout(async () => {
            setLoadingUnassigned(true);
            try {
                const q = existingStudentSearch.trim();
                const res = await srnhsApi.getStudents({
                    unassigned: 1,
                    search: q || undefined,
                    per_page: 100,
                });
                if (!cancelled) {
                    setUnassignedStudents(Array.isArray(res?.data) ? res.data : []);
                }
            } catch (err) {
                console.error('Failed to fetch unassigned students:', err);
                if (!cancelled) setUnassignedStudents([]);
            } finally {
                if (!cancelled) setLoadingUnassigned(false);
            }
        }, existingStudentSearch.trim() ? 180 : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [isRegisterModalOpen, registerDrawerMode, existingStudentSearch]);

    const toggleSelectExistingStudent = (studentId) => {
        const idNum = Number(studentId);
        setSelectedExistingStudentIds((prev) =>
            prev.includes(idNum) ? prev.filter((x) => x !== idNum) : [...prev, idNum]
        );
    };

    const handleEnrollExistingSubmit = async () => {
        const targetClassId = parseInt(formData.school_class_id, 10);
        if (!targetClassId) {
            setFormError('Please select a target class & section first.');
            return;
        }
        if (selectedExistingStudentIds.length === 0) {
            setFormError('Please select at least one unassigned student to enroll.');
            return;
        }

        setFormError(null);
        setEnrollingExisting(true);
        try {
            const res = await srnhsApi.enrollStudentsInClass(targetClassId, {
                student_ids: selectedExistingStudentIds,
            });
            notify.saveSuccess(
                'Students Enrolled',
                res?.message || `Enrolled ${selectedExistingStudentIds.length} student(s) successfully.`
            );
            setSelectedExistingStudentIds([]);
            setExistingStudentSearch('');
            setIsRegisterModalOpen(false);
            await refreshClassesAndStudents();
            if (activeClassroomId) {
                await fetchActiveClassroomDetail(activeClassroomId);
            }
        } catch (err) {
            setFormError(err?.response?.data?.message || err?.message || 'Unable to enroll selected student(s).');
        } finally {
            setEnrollingExisting(false);
        }
    };

    // Helper to render the reusable Student Table
    const renderStudentsTable = (studentRows, emptyMessage, showClassroomColumn = true) => (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-3.5 px-5">Student UUID</th>
                            <th className="py-3.5 px-5">Student Full Name &amp; Email</th>
                            {showClassroomColumn && <th className="py-3.5 px-5">Assigned Classroom</th>}
                            <th className="py-3.5 px-5">Grade &amp; Program</th>
                            <th className="py-3.5 px-5">Status</th>
                            <th className="py-3.5 px-5 text-right">Schedule &amp; Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                        {studentRows.length === 0 ? (
                            <tr>
                                <td colSpan={showClassroomColumn ? 6 : 5} className="py-14 px-6 text-center">
                                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                                        <Users size={24} />
                                    </div>
                                    <div className="text-base font-bold text-slate-800 mb-1">
                                        {emptyMessage.title}
                                    </div>
                                    <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
                                        {emptyMessage.subtitle}
                                    </p>
                                    {emptyMessage.actionButton}
                                </td>
                            </tr>
                        ) : (
                            studentRows.map((s) => {
                                const accStatus = s.user?.account_status || 'active';
                                const mustChange = s.user?.must_change_password;
                                const clsObj = s.school_class || activeClassroom;
                                const strandCode = s.strand || clsObj?.strand;
                                const trackName = s.track || clsObj?.track;
                                const badgeStyle = getStrandBadge(strandCode);
                                const isSHS = (clsObj?.grade_level >= 11) || (trackName && trackName !== 'Junior High School');

                                return (
                                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                                        {/* 1. Student UUID */}
                                        <td className="py-3.5 px-5 whitespace-nowrap">
                                            <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-md">
                                                {s.uuid || s.lrn}
                                            </span>
                                        </td>

                                        {/* 2. Name & Email */}
                                        <td className="py-3.5 px-5">
                                            <div className="font-bold text-slate-900 text-[13.5px]">
                                                {s.name}
                                            </div>
                                            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                                                <Mail size={12} className="text-slate-400" />
                                                <span>{s.email}</span>
                                            </div>
                                        </td>

                                        {/* 3. Classroom (Optional) */}
                                        {showClassroomColumn && (
                                            <td className="py-3.5 px-5">
                                                <button
                                                    type="button"
                                                    onClick={() => clsObj?.id && navigateToClassroom(clsObj.id, 'students')}
                                                    className="text-left group cursor-pointer bg-transparent border-0 p-0"
                                                >
                                                    <div className="font-semibold text-slate-800 group-hover:text-emerald-600 transition-colors text-xs flex items-center gap-1">
                                                        <span>{clsObj?.name || 'Unassigned'}</span>
                                                        <ChevronRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600" />
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                                        Grade {clsObj?.grade_level || 'N/A'} &bull; {clsObj?.room || 'Room TBA'}
                                                    </div>
                                                </button>
                                            </td>
                                        )}

                                        {/* 4. Data Classification */}
                                        <td className="py-3.5 px-5">
                                            <div className="flex items-center gap-1.5">
                                                <span
                                                    style={{
                                                        backgroundColor: badgeStyle.bg,
                                                        borderColor: badgeStyle.border,
                                                        color: badgeStyle.color,
                                                    }}
                                                    className="text-[11px] font-bold px-2 py-0.5 rounded-md border"
                                                >
                                                    {strandCode || (isSHS ? 'SHS' : 'JHS General')}
                                                </span>
                                                <span className="text-[11px] font-semibold text-slate-600">
                                                    Grade {clsObj?.grade_level || '7'}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                {trackName || (isSHS ? 'Senior High Track' : 'Junior High Curriculum')}
                                            </div>
                                        </td>

                                        {/* 5. Status */}
                                        <td className="py-3.5 px-5 whitespace-nowrap">
                                            {accStatus === 'active' && (
                                                <div>
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                        Enrolled
                                                    </span>
                                                    {mustChange && (
                                                        <div className="text-[10px] text-amber-600 font-semibold mt-0.5">
                                                            Temp password active
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                            {accStatus === 'transferred' && <Badge variant="warning">Transferred</Badge>}
                                            {accStatus === 'dropped' && <Badge variant="secondary">Dropped</Badge>}
                                            {accStatus === 'suspended' && <Badge variant="danger">Suspended</Badge>}
                                        </td>

                                        {/* 6. Actions */}
                                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenSchedulePreview(s)}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 transition-colors cursor-pointer"
                                                    title="View & print student's inherited classroom timetable"
                                                >
                                                    <CalendarCheck size={13} />
                                                    <span>Timetable</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenTransfer(s)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                                                    title="Transfer to another classroom"
                                                >
                                                    <ArrowRightLeft size={13} className="text-slate-500" />
                                                    <span>Transfer</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetPassword(s)}
                                                    className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
                                                    title="Reset Student Password"
                                                >
                                                    <Key size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEdit(s)}
                                                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                                                    title="Edit Student Information"
                                                >
                                                    <Edit3 size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteStudent(s)}
                                                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                                                    title="Delete Student Account"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );

    // Export visible students to CSV
    const handleExportStudentsCsv = () => {
        const headers = ['Student Name', 'Email', 'Student ID', 'Grade & Section', 'Room', 'Status'];
        const csvRows = [
            headers.join(','),
            ...students.map((st) => {
                const cls = st.school_class || classes.find((c) => Number(c.id) === Number(st.school_class_id));
                const statusMeta = getEnrollmentStatusMeta(st, Boolean(cls));
                return [
                    `"${(st.name || '').replace(/"/g, '""')}"`,
                    `"${(st.email || '').replace(/"/g, '""')}"`,
                    `"${st.uuid || st.lrn || ''}"`,
                    `"${cls?.name || 'Unassigned'}"`,
                    `"${cls?.room || 'TBA'}"`,
                    `"${statusMeta.label}"`,
                ].join(',');
            }),
        ];
        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'srnhs-students.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDeletePeriodSlot = async (slot) => {
        if (!slot?.id) return;
        try {
            await srnhsApi.deleteSchedule(slot.id);
            notify.success('Class period removed', `${slot.subject?.name || 'Period'} deleted.`);
            if (activeClassroom?.id) {
                await fetchActiveClassroomDetail(activeClassroom.id);
            }
            await refreshClassesAndStudents();
        } catch (err) {
            notify.error('Delete failed', err.response?.data?.message || err.message);
        }
    };

    const displayedStudents = useMemo(() => {
        return students.filter((st) => {
            if (studentGradeFilter !== 'all') {
                const cls = st.school_class || classes.find((c) => Number(c.id) === Number(st.school_class_id));
                if (Number(cls?.grade_level) !== Number(studentGradeFilter)) return false;
            }
            if (studentStatusFilter !== 'all') {
                if (getStudentEnrollmentStatus(st) !== studentStatusFilter) return false;
            }
            return true;
        });
    }, [students, studentGradeFilter, studentStatusFilter, classes]);

    const activeSelectedStudent = useMemo(() => {
        if (displayedStudents.length === 0) return null;
        return displayedStudents.find((s) => Number(s.id) === Number(selectedStudentId)) || displayedStudents[0];
    }, [displayedStudents, selectedStudentId]);

    const activePreviewClass = useMemo(() => {
        if (filteredClassrooms.length === 0) return null;
        return filteredClassrooms.find((c) => Number(c.id) === Number(selectedClassPreviewId)) || filteredClassrooms[0];
    }, [filteredClassrooms, selectedClassPreviewId]);

    const totalSeatsAllClasses = useMemo(
        () => classes.reduce((sum, c) => sum + (Number(c.max_capacity) || 45), 0),
        [classes]
    );

    const activeClassroomTeachingHours = useMemo(() => {
        let mins = 0;
        (activeClassroomSchedules || []).forEach((s) => {
            const diff = timeToMinutes(s.end_time) - timeToMinutes(s.start_time);
            if (diff > 0) mins += diff;
        });
        return Math.round((mins / 60) * 100) / 100;
    }, [activeClassroomSchedules]);

    if (isWizardOpen) {
        return (
            <CreateClassroomWizard
                classes={classes}
                teachers={teachers}
                subjects={subjects}
                existingSchedules={schedules}
                onCancel={() => setIsWizardOpen(false)}
                onCreated={async () => {
                    await refreshClassesAndStudents();
                    setIsWizardOpen(false);
                    setDirectoryMode('classrooms');
                }}
            />
        );
    }

    return (
        <div className="space-y-5 pb-10">
            {/* =====================================================================
                VIEW B: DEDICATED CLASS WORKSPACE (EXACT FIGMA: OVERVIEW / STUDENTS / TIMETABLE / SETTINGS)
               ===================================================================== */}
            {activeClassroom ? (
                <div className="space-y-5">
                    {/* Breadcrumb + Back Link */}
                    <div>
                        <div className="text-xs text-slate-400 font-medium mb-2">
                            <span>Admin portal</span>
                            <span className="mx-1.5">/</span>
                            <button
                                type="button"
                                onClick={() => navigateToClassroom(null)}
                                className="hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer text-slate-400"
                            >
                                Classes &amp; sections
                            </button>
                            <span className="mx-1.5">/</span>
                            <span className="text-slate-600">{activeClassroom.name}</span>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigateToClassroom(null)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 p-0 cursor-pointer mb-2"
                        >
                            <ArrowLeft size={13} />
                            <span>All classes &amp; sections</span>
                        </button>

                        {/* Workspace Header */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            <div>
                                <div className="flex items-center flex-wrap gap-2">
                                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                        {activeClassroom.name}
                                    </h1>
                                    {activeClassroom.grade_level && (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                            Grade {activeClassroom.grade_level}
                                        </span>
                                    )}
                                </div>
                                <div className="text-xs text-slate-500 mt-1.5">
                                    {activeClassroom.section ? (
                                        <>
                                            <span className="font-semibold text-slate-700">Section: {activeClassroom.section}</span>
                                            {' '}&middot;{' '}
                                        </>
                                    ) : null}
                                    {activeClassroom.room || 'Room TBA'} &middot;{' '}
                                    {activeClassroom.strand || 'JHS General'} &middot;{' '}
                                    {activeClassroom.shift || 'Whole day shift'}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                    Class adviser: {activeClassroom.adviser?.name || 'TBA'}
                                </div>
                            </div>

                            <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
                                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                    Active class
                                </span>
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                                >
                                    <Printer size={13} className="text-slate-500" />
                                    <span>Print class data</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Clean Underline Tabs (Overview, Students, Timetable, Settings) */}
                    <div className="border-b border-slate-200/90 flex items-center gap-6 overflow-x-auto">
                        {[
                            { id: 'overview', label: 'Overview' },
                            { id: 'students', label: `Students (${activeClassroomStudents.length})` },
                            { id: 'timetable', label: 'Timetable' },
                            { id: 'settings', label: 'Settings' },
                        ].map((tab) => {
                            const isActive = classroomWorkspaceTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setClassroomWorkspaceTab(tab.id)}
                                    className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-x-0 border-t-0 whitespace-nowrap ${
                                        isActive
                                            ? 'border-[#059669] text-[#059669]'
                                            : 'border-transparent text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* TAB: OVERVIEW */}
                    {classroomWorkspaceTab === 'overview' && (
                        <div className="space-y-5">
                            <div className="bg-white border border-slate-200/90 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                                <div className="p-5">
                                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                        ENROLLMENT
                                    </div>
                                    <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                                        {activeClassroomStudents.length} / {activeClassroom.max_capacity || 45}
                                    </div>
                                    <div className="text-xs text-slate-500 mt-1">
                                        {Math.max(0, (activeClassroom.max_capacity || 45) - activeClassroomStudents.length)} seats available
                                    </div>
                                </div>
                                <div className="p-5">
                                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                        WEEKLY TIMETABLE
                                    </div>
                                    <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                                        {activeClassroomSchedules.length} period{activeClassroomSchedules.length === 1 ? '' : 's'}
                                    </div>
                                    <div className="text-xs text-slate-500 mt-1">
                                        {activeClassroomTeachingHours} teaching hours
                                    </div>
                                </div>
                                <div className="p-5">
                                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                        CLASS ADVISER
                                    </div>
                                    <div className="text-base font-bold text-slate-900 mt-1 truncate">
                                        {activeClassroom.adviser?.name || 'TBA'}
                                    </div>
                                    <div className="text-xs text-slate-500 mt-1">
                                        {activeClassroom.room || 'Room TBA'}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setClassroomWorkspaceTab('students')}
                                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer"
                                >
                                    Manage students
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setClassroomWorkspaceTab('timetable')}
                                    className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer"
                                >
                                    Open weekly timetable
                                </button>
                            </div>
                        </div>
                    )}

                    {/* TAB: STUDENTS (Exact Figma) */}
                    {classroomWorkspaceTab === 'students' && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Enrolled students
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                        {activeClassroomStudents.length} of {activeClassroom.max_capacity || 45} seats filled &middot;{' '}
                                        {Math.max(0, (activeClassroom.max_capacity || 45) - activeClassroomStudents.length)} seats available
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleEnrollToSection(activeClassroom.id, 'existing')}
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer self-start sm:self-auto"
                                >
                                    <Plus size={15} />
                                    <span>Add student</span>
                                </button>
                            </div>

                            <div className="max-w-sm">
                                <input
                                    type="text"
                                    placeholder="Search name, email, or student ID"
                                    value={classroomSearch}
                                    onChange={(e) => setClassroomSearch(e.target.value)}
                                    className="w-full px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                />
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">STUDENT</th>
                                                <th className="py-3 px-4">STUDENT ID</th>
                                                <th className="py-3 px-4">STATUS</th>
                                                <th className="py-3 px-4 text-right">ACTIONS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {activeClassroomStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={4} className="py-10 text-center text-slate-400">
                                                        No students enrolled in {activeClassroom.name} yet.
                                                    </td>
                                                </tr>
                                            ) : (
                                                activeClassroomStudents.map((st) => {
                                                    const isMenuOpen = workspaceStudentMenuId === st.id;
                                                    const statusMeta = getEnrollmentStatusMeta(st, true);
                                                    return (
                                                        <tr key={st.id} className="hover:bg-slate-50/60">
                                                            <td className="py-3.5 px-4">
                                                                <div className="font-semibold text-slate-900">
                                                                    {st.name}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">
                                                                    {st.email}
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <span className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                                                                    {st.uuid || st.lrn || '—'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.badgeClass}`}>
                                                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`} />
                                                                    {statusMeta.label}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right whitespace-nowrap relative">
                                                                <div className="inline-flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenTransfer(st)}
                                                                        className="text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        Transfer
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setWorkspaceStudentMenuId(isMenuOpen ? null : st.id)
                                                                        }
                                                                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        <MoreHorizontal size={15} />
                                                                    </button>
                                                                </div>

                                                                {isMenuOpen && (
                                                                    <div className="absolute right-4 top-11 w-40 bg-white border border-slate-200 rounded-xl shadow-lg p-1 z-30 text-left">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setWorkspaceStudentMenuId(null);
                                                                                handleOpenEdit(st);
                                                                            }}
                                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                        >
                                                                            <Edit3 size={13} className="text-slate-400" />
                                                                            <span>Edit student</span>
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setWorkspaceStudentMenuId(null);
                                                                                handleResetPassword(st);
                                                                            }}
                                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                                        >
                                                                            <Key size={13} className="text-slate-400" />
                                                                            <span>Reset password</span>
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

                            <div className="text-xs text-slate-400">
                                Showing {activeClassroomStudents.length}{' '}
                                {activeClassroomStudents.length === 1 ? 'student' : 'students'}
                            </div>
                        </div>
                    )}

                    {/* TAB: TIMETABLE (Exact Figma + Right-Side Add Period Drawer) */}
                    {classroomWorkspaceTab === 'timetable' && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2.5">
                                        <h2 className="text-base font-bold text-slate-900 m-0">
                                            Weekly timetable
                                        </h2>
                                        <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-medium">
                                            {activeClassroomSchedules.length === 0 ? 'Not scheduled' : 'Scheduled'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5 mb-0">
                                        Monday–Friday &middot; {activeClassroomSchedules.length} period
                                        {activeClassroomSchedules.length === 1 ? '' : 's'} &middot;{' '}
                                        {activeClassroomTeachingHours} teaching hours
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setPeriodDrawer({ isOpen: true, editingSlot: null })}
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer self-start sm:self-auto"
                                >
                                    <Plus size={15} />
                                    <span>Add class period</span>
                                </button>
                            </div>

                            <WeeklyTimetableGrid
                                schedules={activeClassroomSchedules}
                                perspective="section"
                                hours={['07:30', '08:30', '09:30', '10:30', '11:30', '12:30']}
                                showIconInEmpty={false}
                                emptyTitle="Build this class's school week"
                                emptyDescription="No class periods have been added yet. Start with a subject, teacher, day, and time."
                                editable={true}
                                onEditSlot={(slot) => setPeriodDrawer({ isOpen: true, editingSlot: slot })}
                                onDeleteSlot={handleDeletePeriodSlot}
                            />

                            {/* Soft Mint Before Scheduling Callout */}
                            <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <div className="text-xs font-bold text-slate-900">Before scheduling</div>
                                    <div className="text-xs text-slate-600 mt-0.5">
                                        Assign teaching subjects first. Existing room, teacher, and section conflict checks still apply.
                                    </div>
                                </div>

                                {onNavigate && (
                                    <button
                                        type="button"
                                        onClick={() => onNavigate('teachers')}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer shrink-0"
                                    >
                                        <span>Assign subjects</span>
                                        <ArrowRight size={13} />
                                    </button>
                                )}
                            </div>

                            {/* Right-Side Slide-Over Add/Edit Class Period Drawer */}
                            <AddClassPeriodDrawer
                                isOpen={periodDrawer.isOpen}
                                onClose={() => setPeriodDrawer({ isOpen: false, editingSlot: null })}
                                classroom={activeClassroom}
                                subjects={subjects}
                                teachers={teachers}
                                editingSlot={periodDrawer.editingSlot}
                                onSaved={async () => {
                                    await fetchActiveClassroomDetail(activeClassroom.id);
                                    await refreshClassesAndStudents();
                                }}
                            />
                        </div>
                    )}

                    {/* TAB: SETTINGS (Exact Figma Class details) */}
                    {classroomWorkspaceTab === 'settings' && (
                        <form onSubmit={handleSaveClassroomSettings} className="space-y-4">
                            <div className="bg-white rounded-xl border border-slate-200/90 p-6 space-y-5">
                                <div className="pb-4 border-b border-slate-100">
                                    <h2 className="text-base font-bold text-slate-900 m-0">
                                        Class details
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1 mb-0">
                                        Updates apply to this section and its enrolled students.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Class name *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={settingsForm.name}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                                            placeholder="Grade 10 – Rizal"
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Section name *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={settingsForm.section}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, section: e.target.value })}
                                            placeholder="Rizal"
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Grade level *
                                        </label>
                                        <select
                                            value={settingsForm.grade_level}
                                            onChange={(e) => {
                                                const gl = parseInt(e.target.value, 10);
                                                const isShs = gl >= 11;
                                                setSettingsForm({
                                                    ...settingsForm,
                                                    grade_level: gl,
                                                    track: isShs ? 'Academic Track' : 'Junior High School',
                                                    strand: isShs ? 'STEM' : 'JHS General',
                                                });
                                            }}
                                            className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        >
                                            {[7, 8, 9, 10, 11, 12].map((g) => (
                                                <option key={g} value={g}>
                                                    Grade {g} &middot; {g >= 11 ? 'Senior high school' : 'Junior high school'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Classification *
                                        </label>
                                        <select
                                            value={settingsForm.strand}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, strand: e.target.value })}
                                            className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        >
                                            {(STRANDS_BY_TRACK[settingsForm.track] || STRANDS_BY_TRACK['Junior High School']).map((s) => (
                                                <option key={s.code} value={s.code}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                    <div className="md:col-span-6">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Room / building location
                                        </label>
                                        <input
                                            type="text"
                                            value={settingsForm.room}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, room: e.target.value })}
                                            placeholder="Room 202"
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <div className="md:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Maximum capacity *
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="120"
                                            value={settingsForm.max_capacity}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, max_capacity: e.target.value })}
                                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <div className="md:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Class shift *
                                        </label>
                                        <select
                                            value={settingsForm.shift}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, shift: e.target.value })}
                                            className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        >
                                            <option value="Whole Day Shift">Whole day shift</option>
                                            <option value="Morning Shift">Morning shift</option>
                                            <option value="Afternoon Shift">Afternoon shift</option>
                                            <option value="Custom Shift">Custom shift</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Class Adviser Row */}
                                <div className="pt-4 border-t border-slate-100 space-y-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-semibold text-slate-900">Class adviser</div>
                                            <div className="text-xs text-slate-500 mt-0.5">
                                                {(() => {
                                                    const adv = teachers.find((t) => Number(t.id) === Number(settingsForm.adviser_id));
                                                    return adv
                                                        ? `${adv.name} · ${adv.specialization || 'Faculty'}`
                                                        : 'TBA — No adviser assigned';
                                                })()}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setShowAdviserSelect((p) => !p)}
                                            className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer self-start sm:self-auto"
                                        >
                                            {showAdviserSelect ? 'Done' : 'Change adviser'}
                                        </button>
                                    </div>

                                    {showAdviserSelect && (() => {
                                        const gradeEligibleTeachers = teachers.filter(
                                            (t) =>
                                                isTeacherAuthorizedForGrade(t, settingsForm.grade_level) &&
                                                t.permissions?.is_adviser_eligible !== false
                                        );
                                        const availableCount = gradeEligibleTeachers.filter((t) => {
                                            const advisingOther = classes.some(
                                                (c) => Number(c.adviser_id) === Number(t.id) && Number(c.id) !== Number(activeClassroom?.id)
                                            );
                                            return !advisingOther;
                                        }).length;

                                        return (
                                            <div className="space-y-1.5">
                                                <select
                                                    value={settingsForm.adviser_id}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, adviser_id: e.target.value })}
                                                    className="w-full px-3 py-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-[#059669]"
                                                >
                                                    <option value="">TBA — To Be Assigned</option>
                                                    {gradeEligibleTeachers.map((t) => {
                                                        const advisingClass = classes.find(
                                                            (c) => Number(c.adviser_id) === Number(t.id) && Number(c.id) !== Number(activeClassroom?.id)
                                                        );
                                                        const isCurrent = Number(t.id) === Number(activeClassroom?.adviser_id);
                                                        const isBusy = Boolean(advisingClass);
                                                        const statusTag = isCurrent
                                                            ? ' — Current adviser'
                                                            : isBusy
                                                            ? ` — Adviser of ${advisingClass.name}`
                                                            : ' — Available · Subject teacher';
                                                        return (
                                                            <option key={t.id} value={t.id} disabled={isBusy}>
                                                                {t.name} ({t.specialization || 'Faculty'}){statusTag}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                                <div className="text-[11px] text-slate-500">
                                                    Showing Grade {settingsForm.grade_level} adviser-eligible teachers ({availableCount}{' '}
                                                    {availableCount === 1 ? 'available' : 'available'}). Teachers assigned to other grade levels can be reassigned under{' '}
                                                    <span className="font-semibold text-slate-700">Teachers &rarr; Academic role</span>.
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Bottom Save / Cancel Bar */}
                            <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-4 text-xs text-slate-500">
                                    <span>
                                        {activeClassroomStudents.length} {activeClassroomStudents.length === 1 ? 'student' : 'students'} enrolled &middot;{' '}
                                        {Math.max(0, (activeClassroom.max_capacity || 45) - activeClassroomStudents.length)} seats available
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleDeleteClassroom}
                                        className="text-xs font-medium text-red-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                    >
                                        Delete class
                                    </button>
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setClassroomWorkspaceTab('students')}
                                        className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={savingSettings}
                                        className="px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold border-0 cursor-pointer"
                                    >
                                        {savingSettings ? 'Saving...' : 'Save changes'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            ) : (
                /* =====================================================================
                    VIEW A: ADMIN · STUDENTS & ADMIN · CLASSES & SECTIONS (EXACT FIGMA)
                   ===================================================================== */
                <div className="space-y-5">
                    {directoryMode === 'all-students' ? (
                        <>
                            {/* Breadcrumb + Header */}
                            <div>
                                <div className="text-xs text-slate-400 font-medium mb-2">
                                    <span>Admin portal</span>
                                    <span className="mx-1.5">/</span>
                                    <span className="text-slate-600">Students</span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                            Students
                                        </h1>
                                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                                            Manage enrollment and keep student records connected to their class.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleEnrollToSection(classes[0]?.id || '', 'new')}
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer self-start sm:self-auto"
                                    >
                                        <Plus size={15} />
                                        <span>Add student</span>
                                    </button>
                                </div>
                            </div>

                            {/* Soft Mint Summary Banner */}
                            <div className="bg-[#EAF6F0] border border-emerald-200/70 rounded-xl px-5 py-4">
                                <div className="text-sm font-bold text-slate-900">
                                    {stats.enrolled_students ?? stats.active_accounts ?? stats.total_students} enrolled{' '}
                                    {(stats.enrolled_students ?? stats.active_accounts ?? stats.total_students) === 1 ? 'student' : 'students'}
                                </div>
                                <div className="text-xs text-slate-600 mt-0.5">
                                    {classes.length} active {classes.length === 1 ? 'section' : 'sections'} &middot;{' '}
                                    {totalAvailableSeats} seats available &middot; {stats.senior_high_students} senior high learners
                                </div>
                            </div>

                            {/* Search + All grades + Filters + Export list Toolbar */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center flex-wrap gap-2.5 flex-1">
                                    <div className="relative flex-1 min-w-[200px] max-w-md">
                                        <Search
                                            size={14}
                                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Search name, email, or student ID"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                        />
                                    </div>

                                    <select
                                        value={studentGradeFilter}
                                        onChange={(e) => setStudentGradeFilter(e.target.value)}
                                        className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    >
                                        <option value="all">All grades</option>
                                        {[7, 8, 9, 10, 11, 12].map((g) => (
                                            <option key={g} value={g}>Grade {g}</option>
                                        ))}
                                    </select>

                                    <button
                                        type="button"
                                        onClick={() => setShowStudentFilters((p) => !p)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                                    >
                                        <SlidersHorizontal size={13} className="text-slate-500" />
                                        <span>Filters</span>
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleExportStudentsCsv}
                                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                                >
                                    <Download size={13} className="text-slate-500" />
                                    <span>Export list</span>
                                </button>
                            </div>

                            {showStudentFilters && (
                                <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 flex items-center flex-wrap gap-3">
                                    <select
                                        value={classFilter}
                                        onChange={(e) => setClassFilter(e.target.value)}
                                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                                    >
                                        <option value="all">All sections</option>
                                        {classes.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={strandFilter}
                                        onChange={(e) => setStrandFilter(e.target.value)}
                                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                                    >
                                        <option value="all">All strands</option>
                                        {['JHS General', 'STEM', 'HUMSS', 'ABM', 'GAS', 'TVL-ICT', 'TVL-HE'].map((st) => (
                                            <option key={st} value={st}>{st}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={studentStatusFilter}
                                        onChange={(e) => setStudentStatusFilter(e.target.value)}
                                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                                    >
                                        <option value="all">All statuses</option>
                                        <option value="active">Enrolled (Active)</option>
                                        <option value="transferred">Transferred Out</option>
                                        <option value="dropped">Dropped / Inactive</option>
                                        <option value="suspended">Suspended</option>
                                    </select>
                                </div>
                            )}

                            {/* Clean Students Table */}
                            <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">STUDENT</th>
                                                <th className="py-3 px-4">STUDENT ID</th>
                                                <th className="py-3 px-4">GRADE LEVEL</th>
                                                <th className="py-3 px-4">CLASS &amp; SECTION</th>
                                                <th className="py-3 px-4">ROOM</th>
                                                <th className="py-3 px-4">STATUS</th>
                                                <th className="py-3 px-4 text-right">ACTIONS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {loading ? (
                                                <tr>
                                                    <td colSpan={7} className="py-10 text-center text-slate-400">
                                                        Loading students...
                                                    </td>
                                                </tr>
                                            ) : displayedStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="py-10 text-center text-slate-400">
                                                        No student records found.
                                                    </td>
                                                </tr>
                                            ) : (
                                                displayedStudents.map((st) => {
                                                    const cls = st.school_class || classes.find((c) => Number(c.id) === Number(st.school_class_id));
                                                    const isSelected = activeSelectedStudent && Number(activeSelectedStudent.id) === Number(st.id);
                                                    const statusMeta = getEnrollmentStatusMeta(st, Boolean(cls));
                                                    return (
                                                        <tr
                                                            key={st.id}
                                                            onClick={() => setSelectedStudentId(st.id)}
                                                            className={`cursor-pointer transition-colors ${
                                                                isSelected ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'
                                                            }`}
                                                        >
                                                            <td className="py-3.5 px-4">
                                                                <div className="font-semibold text-slate-900">
                                                                    {st.name}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">
                                                                    {st.email}
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <span className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                                                                    {st.uuid || st.lrn || '—'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                {cls?.grade_level ? (
                                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                                        Grade {cls.grade_level}
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200/80">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                                                                        Not assigned
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <div className={`font-medium ${cls ? 'text-slate-800' : 'text-slate-400'}`}>
                                                                    {cls?.name || 'Unassigned'}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">
                                                                    {cls ? (
                                                                        <>
                                                                            {cls.section ? `Section: ${cls.section} · ` : ''}
                                                                            {cls.strand || st.strand || 'JHS General'}
                                                                        </>
                                                                    ) : (
                                                                        'Not yet enrolled in a class'
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                                {cls?.room || '—'}
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.badgeClass}`}>
                                                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`} />
                                                                    {statusMeta.label}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setSelectedStudentId(st.id);
                                                                    }}
                                                                    className="text-xs font-semibold text-slate-700 hover:text-[#059669] bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    View record
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="text-xs text-slate-400">
                                Showing {displayedStudents.length}{' '}
                                {displayedStudents.length === 1 ? 'student' : 'students'}
                            </div>

                            {/* Bottom Selected Student Record Card (Exact Figma) */}
                            {activeSelectedStudent && (() => {
                                const cls =
                                    activeSelectedStudent.school_class ||
                                    classes.find((c) => Number(c.id) === Number(activeSelectedStudent.school_class_id));
                                const selectedStatusMeta = getEnrollmentStatusMeta(activeSelectedStudent, Boolean(cls));
                                return (
                                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 space-y-5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <div className="text-base font-bold text-slate-900">
                                                    {activeSelectedStudent.name}
                                                </div>
                                                <div className="text-xs text-slate-400 mt-0.5">Student record</div>
                                            </div>
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${selectedStatusMeta.badgeClass}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${selectedStatusMeta.dotClass}`} />
                                                {selectedStatusMeta.label}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                    STUDENT ID
                                                </div>
                                                <div className="font-mono text-xs font-semibold text-slate-800 mt-1 break-all">
                                                    {activeSelectedStudent.uuid || activeSelectedStudent.lrn || '—'}
                                                </div>
                                            </div>

                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                    CLASS &amp; SECTION
                                                </div>
                                                <div className="text-xs font-semibold text-slate-800 mt-1 flex items-center flex-wrap gap-1.5">
                                                    {cls ? (
                                                        <>
                                                            {cls.grade_level && (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                                    Grade {cls.grade_level}
                                                                </span>
                                                            )}
                                                            <span>
                                                                {cls.name}
                                                                {cls.section ? ` (${cls.section})` : ''} &middot; {cls.room || 'Room TBA'}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className="text-slate-500 font-medium">
                                                            Unassigned &mdash; Not yet enrolled in a class
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 relative">
                                            <div className="flex items-center flex-wrap gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenSchedulePreview(activeSelectedStudent)}
                                                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer"
                                                >
                                                    View timetable
                                                </button>
                                                {!isSubAdmin && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenTransfer(activeSelectedStudent)}
                                                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold cursor-pointer"
                                                >
                                                    Transfer student
                                                </button>
                                                )}
                                            </div>

                                            {!isSubAdmin && (
                                            <div className="relative">
                                                <button
                                                    type="button"
                                                    onClick={() => setStudentMoreMenuOpen((p) => !p)}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                                >
                                                    <span>More actions</span>
                                                    <MoreHorizontal size={14} />
                                                </button>

                                                {studentMoreMenuOpen && (
                                                    <div className="absolute right-0 bottom-8 w-44 bg-white border border-slate-200 rounded-xl shadow-lg p-1 z-30 text-left">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setStudentMoreMenuOpen(false);
                                                                handleOpenEdit(activeSelectedStudent);
                                                            }}
                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                        >
                                                            <Edit3 size={13} className="text-slate-400" />
                                                            <span>Edit student</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setStudentMoreMenuOpen(false);
                                                                handleResetPassword(activeSelectedStudent);
                                                            }}
                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                        >
                                                            <Key size={13} className="text-slate-400" />
                                                            <span>Reset password</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setStudentMoreMenuOpen(false);
                                                                handleDeleteStudent(activeSelectedStudent);
                                                            }}
                                                            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg bg-transparent border-0 cursor-pointer"
                                                        >
                                                            <Trash2 size={13} />
                                                            <span>Delete student</span>
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}
                        </>
                    ) : (
                        <>
                            {/* ADMIN · CLASSES & SECTIONS (EXACT FIGMA) */}
                            <div>
                                <div className="text-xs text-slate-400 font-medium mb-2">
                                    <span>Admin portal</span>
                                    <span className="mx-1.5">/</span>
                                    <span className="text-slate-600">Classes &amp; sections</span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight m-0">
                                            Classes &amp; sections
                                        </h1>
                                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
                                            Organize sections, assign advisers, and manage class timetables.
                                        </p>
                                    </div>

                                    {!isWizardOpen && (
                                        <button
                                            type="button"
                                            onClick={() => setIsWizardOpen(true)}
                                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer self-start sm:self-auto"
                                        >
                                            <Plus size={15} />
                                            <span>Add class</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Section Count Summary */}
                            <div>
                                <div className="text-sm font-bold text-slate-900">
                                    {classes.length} {classes.length === 1 ? 'section' : 'sections'}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                    {stats.total_students} enrolled {stats.total_students === 1 ? 'student' : 'students'} / {totalSeatsAllClasses} total seats
                                </div>
                            </div>

                            {/* Search + All grade levels + Filters */}
                            <div className="flex items-center flex-wrap gap-2.5">
                                <div className="relative flex-1 min-w-[200px] max-w-md">
                                    <Search
                                        size={14}
                                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Search section or room"
                                        value={classroomGridSearch}
                                        onChange={(e) => setClassroomGridSearch(e.target.value)}
                                        className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                </div>

                                <select
                                    value={gradeGroupFilter}
                                    onChange={(e) => setGradeGroupFilter(e.target.value)}
                                    className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                >
                                    <option value="all">All grade levels</option>
                                    <option value="jhs">Junior high (7–10)</option>
                                    <option value="shs">Senior high (11–12)</option>
                                </select>

                                <button
                                    type="button"
                                    onClick={() => setShowClassFilters((p) => !p)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                                >
                                    <SlidersHorizontal size={13} className="text-slate-500" />
                                    <span>Filters</span>
                                </button>
                            </div>

                            {showClassFilters && (
                                <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 text-xs text-slate-500">
                                    Showing {filteredClassrooms.length} of {classes.length} sections. Use the search box or level selector above to narrow results.
                                </div>
                            )}

                            {/* Clean Sections Table */}
                            <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">CLASS NAME</th>
                                                <th className="py-3 px-4">GRADE LEVEL</th>
                                                <th className="py-3 px-4">SECTION</th>
                                                <th className="py-3 px-4">CLASS ADVISER</th>
                                                <th className="py-3 px-4">ENROLLMENT</th>
                                                <th className="py-3 px-4">TIMETABLE</th>
                                                <th className="py-3 px-4 text-right" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginatedClassrooms.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="py-10 text-center text-slate-400">
                                                        No class sections found.
                                                    </td>
                                                </tr>
                                            ) : (
                                                paginatedClassrooms.map((c) => {
                                                    const enrolled = c.students_count ?? (c.students ? c.students.length : 0);
                                                    const maxCap = c.max_capacity || 45;
                                                    const periodCount = c.schedules_count ?? schedules.filter((s) => Number(s.school_class_id) === Number(c.id)).length;
                                                    const isSelected = activePreviewClass && Number(activePreviewClass.id) === Number(c.id);

                                                    return (
                                                        <tr
                                                            key={c.id}
                                                            onClick={() => setSelectedClassPreviewId(c.id)}
                                                            className={`cursor-pointer transition-colors ${
                                                                isSelected ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'
                                                            }`}
                                                        >
                                                            <td className="py-3.5 px-4">
                                                                <div className="font-semibold text-slate-900">{c.name}</div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">
                                                                    {Number(c.grade_level) >= 11 ? 'Senior high' : 'Junior high'} &middot; {c.strand || 'JHS General'}
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                                    Grade {c.grade_level || '—'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                                <div className="font-medium text-slate-800">
                                                                    {c.section || '—'}
                                                                </div>
                                                                {c.room && (
                                                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                                                        {c.room}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <div className="text-slate-800 font-medium">
                                                                    {c.adviser?.name || 'TBA'}
                                                                </div>
                                                                {c.adviser?.specialization && (
                                                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                                                        {c.adviser.specialization}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <div className="font-medium text-slate-800 tabular-nums">
                                                                    {enrolled} / {maxCap} students
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 mt-0.5">
                                                                    {Math.max(0, maxCap - enrolled)} seats available
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <span
                                                                    className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-medium ${
                                                                        periodCount > 0
                                                                            ? 'bg-emerald-50 text-[#059669]'
                                                                            : 'bg-slate-100 text-slate-500'
                                                                    }`}
                                                                >
                                                                    {periodCount > 0 ? `${periodCount} periods` : 'Not scheduled'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        navigateToClassroom(c.id, 'students');
                                                                    }}
                                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#059669] bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <span>Open class</span>
                                                                    <ArrowRight size={13} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="text-xs text-slate-400">
                                Showing {filteredClassrooms.length}{' '}
                                {filteredClassrooms.length === 1 ? 'section' : 'sections'}
                            </div>

                            {/* Bottom Selected Section Summary Card (Exact Figma) */}
                            {activePreviewClass && (() => {
                                const periodCount =
                                    activePreviewClass.schedules_count ??
                                    schedules.filter((s) => Number(s.school_class_id) === Number(activePreviewClass.id)).length;
                                return (
                                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 space-y-5">
                                        <div>
                                            <div className="flex items-center flex-wrap gap-2">
                                                <div className="text-base font-bold text-slate-900">
                                                    {activePreviewClass.name}
                                                </div>
                                                {activePreviewClass.grade_level && (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                        Grade {activePreviewClass.grade_level}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-xs text-slate-500 mt-0.5">
                                                {activePreviewClass.section ? (
                                                    <>
                                                        <span className="font-semibold text-slate-700">Section: {activePreviewClass.section}</span>
                                                        {' '}&middot;{' '}
                                                    </>
                                                ) : null}
                                                {Number(activePreviewClass.grade_level) >= 11 ? 'Senior high school' : 'Junior high school'} &middot;{' '}
                                                {activePreviewClass.strand || 'JHS General'}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                    ROOM
                                                </div>
                                                <div className="font-semibold text-slate-900 mt-1">
                                                    {activePreviewClass.room || 'Room TBA'}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                    CLASS SHIFT
                                                </div>
                                                <div className="font-semibold text-slate-900 mt-1">
                                                    {activePreviewClass.shift || 'Whole day'}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                    CLASS ADVISER
                                                </div>
                                                <div className="font-semibold text-slate-900 mt-1">
                                                    {activePreviewClass.adviser?.name || 'TBA'}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <span className="text-xs text-slate-500">
                                                {periodCount === 0
                                                    ? 'No class periods scheduled'
                                                    : `${periodCount} class period${periodCount === 1 ? '' : 's'} scheduled`}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => navigateToClassroom(activePreviewClass.id, 'students')}
                                                className="px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold border-0 cursor-pointer self-start sm:self-auto"
                                            >
                                                Open class workspace
                                            </button>
                                        </div>
                                    </div>
                                );
                            })()}
                        </>
                    )}
                </div>
            )}

            {/* =========================================================
                ENROLL STUDENT MODAL (STANDARD GREEN MODAL)
               ========================================================= */}
            <StandardModal
                isOpen={isRegisterModalOpen}
                onClose={() => !(isSubmitting || enrollingExisting) && setIsRegisterModalOpen(false)}
                disableClose={isSubmitting || enrollingExisting}
                icon={GraduationCap}
                eyebrow="Students"
                title={registerDrawerMode === 'existing' ? 'Enroll existing student' : 'Add student'}
                subtitle={
                    registerDrawerMode === 'existing'
                        ? 'Search by Student ID, name, or email to enroll unassigned learners into this class.'
                        : 'Create a new student account and link them to their assigned class timetable.'
                }
                maxWidthClass="max-w-lg"
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setIsRegisterModalOpen(false)}
                            disabled={isSubmitting || enrollingExisting}
                            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        {registerDrawerMode === 'existing' ? (
                            <button
                                type="button"
                                onClick={handleEnrollExistingSubmit}
                                disabled={enrollingExisting || selectedExistingStudentIds.length === 0 || !formData.school_class_id}
                                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white border-0 cursor-pointer disabled:opacity-50"
                            >
                                {enrollingExisting
                                    ? 'Enrolling...'
                                    : selectedExistingStudentIds.length > 0
                                    ? `Enroll selected (${selectedExistingStudentIds.length})`
                                    : 'Enroll selected'}
                            </button>
                        ) : verifyStepOpen ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setVerifyStepOpen(false);
                                        setVerifyConfirmed(false);
                                        setFormError(null);
                                    }}
                                    disabled={isSubmitting}
                                    className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                                >
                                    Back to edit
                                </button>
                                <button
                                    type="button"
                                    onClick={handleRegisterSubmit}
                                    disabled={isSubmitting || !verifyConfirmed}
                                    className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white border-0 cursor-pointer disabled:opacity-50"
                                >
                                    {isSubmitting ? 'Creating student...' : 'Confirm & create student'}
                                </button>
                            </>
                        ) : (
                            <button
                                type="submit"
                                form="registerForm"
                                disabled={isSubmitting || duplicateCheck.exists}
                                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#059669] hover:bg-[#047857] text-white border-0 cursor-pointer disabled:opacity-50"
                            >
                                {isSubmitting
                                    ? 'Saving student...'
                                    : isSubAdmin
                                    ? 'Review & verify'
                                    : 'Add student'}
                            </button>
                        )}
                    </>
                }
            >
                {/* 2-Tab Mode Toggle: Enroll Existing vs Create New */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mb-4">
                    <button
                        type="button"
                        onClick={() => {
                            setRegisterDrawerMode('existing');
                            setFormError(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer border-0 ${
                            registerDrawerMode === 'existing'
                                ? 'bg-white text-[#059669] shadow-xs'
                                : 'bg-transparent text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Enroll existing
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setRegisterDrawerMode('new');
                            setFormError(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer border-0 ${
                            registerDrawerMode === 'new'
                                ? 'bg-white text-[#059669] shadow-xs'
                                : 'bg-transparent text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Create new student
                    </button>
                </div>

                {formError && (
                    <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs flex items-start gap-2">
                        <AlertCircle size={15} className="text-red-600 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                    </div>
                )}

                {registerDrawerMode === 'existing' ? (() => {
                    const targetClass = classes.find((c) => Number(c.id) === Number(formData.school_class_id));
                    const filledSeats = targetClass ? (targetClass.students_count ?? targetClass.students?.length ?? 0) : 0;
                    const maxCap = targetClass?.max_capacity || 45;
                    const seatsLeft = Math.max(0, maxCap - filledSeats);

                    return (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Target class &amp; section *
                                </label>
                                <select
                                    className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    value={formData.school_class_id}
                                    onChange={(e) => setFormData({ ...formData, school_class_id: e.target.value })}
                                >
                                    <option value="">Select a classroom section</option>
                                    {classes.map((c) => {
                                        const count = c.students_count ?? (c.students ? c.students.length : 0);
                                        const cap = c.max_capacity || 45;
                                        return (
                                            <option key={c.id} value={c.id} disabled={count >= cap}>
                                                {c.name} — Grade {c.grade_level} ({count}/{cap})
                                            </option>
                                        );
                                    })}
                                </select>
                                {targetClass && (
                                    <div className="text-[11px] text-slate-500 mt-1">
                                        {seatsLeft} seat{seatsLeft === 1 ? '' : 's'} available in {targetClass.name}
                                        {selectedExistingStudentIds.length > 0 && (
                                            <span className="font-semibold text-[#059669]">
                                                {' '}&middot; {selectedExistingStudentIds.length} selected
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Search unassigned students
                                </label>
                                <div className="relative">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="text"
                                        value={existingStudentSearch}
                                        onChange={(e) => setExistingStudentSearch(e.target.value)}
                                        placeholder="Paste Student ID (e.g. STU-NO-261202-01), name, or email"
                                        className="w-full pl-9 pr-8 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                    />
                                    {existingStudentSearch && (
                                        <button
                                            type="button"
                                            onClick={() => setExistingStudentSearch('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                                            title="Clear search"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-1">
                                    Paste a Student ID directly to fetch the matching unassigned student right away.
                                </div>
                            </div>

                            <div className="border border-slate-200/90 rounded-xl overflow-hidden bg-white">
                                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                                    {loadingUnassigned ? (
                                        <div className="py-10 text-center text-xs text-slate-400">
                                            Searching unassigned students...
                                        </div>
                                    ) : unassignedStudents.length === 0 ? (
                                        <div className="py-10 px-4 text-center space-y-2">
                                            <div className="text-xs font-semibold text-slate-700">
                                                {existingStudentSearch.trim()
                                                    ? `No unassigned student found for "${existingStudentSearch.trim()}"`
                                                    : 'No unassigned students right now'}
                                            </div>
                                            <p className="text-[11px] text-slate-400 m-0">
                                                {existingStudentSearch.trim()
                                                    ? 'Double-check the Student ID or verify they are not already enrolled in another section.'
                                                    : 'All existing students are already assigned to a classroom. Switch to Create new student to add someone new.'}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setRegisterDrawerMode('new')}
                                                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:text-[#047857] bg-transparent border-0 cursor-pointer"
                                            >
                                                <Plus size={13} />
                                                <span>Create new student instead</span>
                                            </button>
                                        </div>
                                    ) : (
                                        unassignedStudents.map((st) => {
                                            const isChecked = selectedExistingStudentIds.includes(Number(st.id));
                                            return (
                                                <label
                                                    key={st.id}
                                                    className={`flex items-start gap-3 px-3.5 py-3 cursor-pointer transition-colors ${
                                                        isChecked ? 'bg-emerald-50/60' : 'hover:bg-slate-50/70'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleSelectExistingStudent(st.id)}
                                                        className="mt-0.5 accent-[#059669] cursor-pointer"
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-xs font-semibold text-slate-900 truncate">
                                                                {st.name}
                                                            </span>
                                                            <span className="font-mono text-[10.5px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                                                                {st.uuid || st.lrn}
                                                            </span>
                                                        </div>
                                                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                                            {st.email}
                                                        </div>
                                                    </div>
                                                </label>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })() : verifyStepOpen ? (() => {
                    const selectedCls = classes.find((c) => Number(c.id) === Number(formData.school_class_id));
                    return (
                        <div className="space-y-4">
                            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                <div>
                                    <div className="font-bold">Verify student details before saving</div>
                                    <p className="m-0 mt-0.5 leading-relaxed">
                                        Sub-admins cannot edit student profiles after creation. Please double-check the spelling of the student&apos;s name and email below.
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 divide-y divide-slate-200/70 text-xs">
                                <div className="px-4 py-3 flex items-center justify-between gap-3">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Full name</span>
                                    <span className="font-bold text-slate-900 text-right">{formData.name}</span>
                                </div>
                                <div className="px-4 py-3 flex items-center justify-between gap-3">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Email address</span>
                                    <span className="font-semibold text-slate-900 text-right break-all">{formData.email}</span>
                                </div>
                                <div className="px-4 py-3 flex items-center justify-between gap-3">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Assigned class</span>
                                    <span className="font-semibold text-slate-800 text-right">
                                        {selectedCls ? `${selectedCls.name} (Grade ${selectedCls.grade_level})` : 'Unassigned'}
                                    </span>
                                </div>
                                <div className="px-4 py-3 flex items-center justify-between gap-3">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Track / Strand</span>
                                    <span className="font-semibold text-slate-800 text-right">
                                        {formData.track} &middot; {formData.strand}
                                    </span>
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-emerald-200 bg-[#EAF6F0]/60 cursor-pointer text-xs text-slate-800">
                                <input
                                    type="checkbox"
                                    checked={verifyConfirmed}
                                    onChange={(e) => setVerifyConfirmed(e.target.checked)}
                                    className="mt-0.5 accent-[#059669] cursor-pointer"
                                />
                                <span className="font-semibold leading-snug">
                                    I have verified that the student&apos;s full name, email address, and class assignment are accurate with no typos.
                                </span>
                            </label>
                        </div>
                    );
                })() : (
                <>
                {duplicateCheck.hasChecked && (
                    <div
                        className={`p-3 rounded-lg flex items-start gap-2.5 text-xs border ${
                            duplicateCheck.exists
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-[#EAF6F0] border-emerald-200 text-emerald-900'
                        }`}
                    >
                        {duplicateCheck.exists ? (
                            <>
                                <ShieldAlert size={16} className="text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <strong>Duplicate record detected</strong>
                                    <p className="m-0 mt-0.5">{duplicateCheck.message}</p>
                                </div>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={16} className="text-[#059669] shrink-0 mt-0.5" />
                                <div>
                                    <strong>Unique learner verified</strong>
                                    <p className="m-0 mt-0.5">Email is available and ready for enrollment.</p>
                                </div>
                            </>
                        )}
                    </div>
                )}

                <form id="registerForm" onSubmit={handleRegisterSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Full student name *
                        </label>
                        <input
                            type="text"
                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            placeholder="e.g. Juan Dela Cruz"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Student email address *
                        </label>
                        <input
                            type="email"
                            className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            placeholder="e.g. j.delacruz@gmail.com"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            onCopy={(e) => e.preventDefault()}
                            onCut={(e) => e.preventDefault()}
                            required
                        />
                        {(() => {
                            const suggestion = getEmailTypoSuggestion(formData.email);
                            if (!suggestion) return null;
                            return (
                                <div className="text-[11px] text-amber-700 mt-1">
                                    Did you mean{' '}
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, email: suggestion })}
                                        className="font-semibold underline text-amber-800 bg-transparent border-0 p-0 cursor-pointer"
                                    >
                                        {suggestion}
                                    </button>
                                    ?
                                </div>
                            );
                        })()}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Confirm email address *
                        </label>
                        <input
                            type="email"
                            autoComplete="off"
                            className={`w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border rounded-lg outline-none ${
                                confirmStudentEmail && !emailsMatch(formData.email, confirmStudentEmail)
                                    ? 'border-red-300 focus:border-red-500'
                                    : 'border-slate-200 focus:border-[#059669]'
                            }`}
                            placeholder="Re-enter student email address"
                            value={confirmStudentEmail}
                            onChange={(e) => setConfirmStudentEmail(e.target.value)}
                            onPaste={(e) => e.preventDefault()}
                            onDrop={(e) => e.preventDefault()}
                            onCopy={(e) => e.preventDefault()}
                            onCut={(e) => e.preventDefault()}
                            required
                        />
                        {confirmStudentEmail && (
                            <div
                                className={`text-[11px] font-medium mt-1 ${
                                    emailsMatch(formData.email, confirmStudentEmail)
                                        ? 'text-[#059669]'
                                        : 'text-red-600'
                                }`}
                            >
                                {emailsMatch(formData.email, confirmStudentEmail)
                                    ? 'Emails match'
                                    : 'Emails do not match'}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Assigned class &amp; section
                        </label>
                        <select
                            className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                            value={formData.school_class_id}
                            onChange={(e) => handleClassChange(e.target.value)}
                        >
                            <option value="">Leave unassigned (enroll later)</option>
                            {classes.map((c) => {
                                const enrolled = c.students_count ?? (c.students ? c.students.length : 0);
                                const maxCap = c.max_capacity || 45;
                                const isFull = enrolled >= maxCap;
                                return (
                                    <option key={c.id} value={c.id} disabled={isFull}>
                                        {c.name} ({enrolled}/{maxCap}) {isFull ? '— FULL' : ''}
                                    </option>
                                );
                            })}
                        </select>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-3.5">
                        <div className="text-xs font-bold text-slate-900">
                            Curriculum classification
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Curriculum track
                            </label>
                            <select
                                className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                value={formData.track}
                                onChange={(e) => handleTrackChange(e.target.value)}
                                required
                            >
                                {ACADEMIC_TRACKS.map((t) => (
                                    <option key={t.value} value={t.value}>{t.label}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Strand / classification
                            </label>
                            <select
                                className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg outline-none focus:border-[#059669]"
                                value={formData.strand}
                                onChange={(e) => setFormData({ ...formData, strand: e.target.value })}
                                required
                            >
                                {(STRANDS_BY_TRACK[formData.track] || STRANDS_BY_TRACK['Academic Track']).map((s) => (
                                    <option key={s.code} value={s.code}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Initial temporary password *
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    className="flex-1 px-3.5 py-2.5 text-xs font-mono font-semibold text-[#059669] bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-[#059669]"
                                    value={formData.custom_temp_password}
                                    onChange={(e) => setFormData({ ...formData, custom_temp_password: e.target.value })}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, custom_temp_password: generateInitialPassword() })}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer whitespace-nowrap"
                                >
                                    <RefreshCw size={13} />
                                    <span>Re-roll</span>
                                </button>
                            </div>
                        </div>

                        <div className="text-[11px] text-slate-400">
                            Student ID is generated automatically on save and cannot be changed afterward.
                        </div>
                    </div>
                </form>
                </>
                )}
            </StandardModal>

            {/* =========================================================
                CREDENTIALS ISSUED MODAL (STANDARD GREEN MODAL)
               ========================================================= */}
            <StandardModal
                isOpen={Boolean(credentialsModal.isOpen && credentialsModal.data)}
                onClose={() => setCredentialsModal({ isOpen: false, data: null, copied: false })}
                zIndexClass="z-[9995]"
                maxWidthClass="max-w-md"
                icon={ShieldCheck}
                title="Student Account Ready!"
                subtitle="Portal credentials & UUID generated"
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setCredentialsModal({ isOpen: false, data: null, copied: false })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={handleCopyCredentials}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            {credentialsModal.copied ? <Check size={14} /> : <Copy size={14} />}
                            <span>{credentialsModal.copied ? 'Copied!' : 'Copy Credentials'}</span>
                        </button>
                    </>
                }
            >
                {credentialsModal.data && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                        <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Student Name:</span>
                            <strong className="text-slate-900">{credentialsModal.data.name}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Student UUID:</span>
                            <span className="font-mono font-bold text-emerald-700">{credentialsModal.data.uuid || credentialsModal.data.lrn}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Assigned Classroom:</span>
                            <strong className="text-slate-900">{credentialsModal.data.class_name}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Login Email:</span>
                            <strong className="text-slate-900">{credentialsModal.data.email}</strong>
                        </div>
                        <div className="pt-2 border-t border-slate-200 flex justify-between items-center gap-2">
                            <span className="text-slate-500">Temporary Password:</span>
                            <span className="font-mono text-sm font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                                {credentialsModal.data.temporary_password}
                            </span>
                        </div>
                    </div>
                )}
            </StandardModal>

            {/* =========================================================
                TRANSFER CLASSROOM MODAL (STANDARD GREEN MODAL)
               ========================================================= */}
            <StandardModal
                isOpen={Boolean(transferModal.isOpen && transferModal.student)}
                onClose={() => setTransferModal({ isOpen: false, student: null, newClassId: '' })}
                maxWidthClass="max-w-md"
                icon={ArrowRightLeft}
                title="Transfer Student Classroom"
                subtitle="Move learner to an active section"
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setTransferModal({ isOpen: false, student: null, newClassId: '' })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirmTransfer}
                            className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            Confirm Transfer
                        </button>
                    </>
                }
            >
                {transferModal.student && (
                    <div className="space-y-4">
                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                            <div className="text-xs font-bold text-emerald-900">{transferModal.student.name}</div>
                            <div className="text-[11px] font-mono text-emerald-700 mt-0.5">
                                UUID: {transferModal.student.uuid || transferModal.student.lrn}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Select Destination Classroom (Timetable Auto-Syncs)
                            </label>
                            <select
                                className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                                value={transferModal.newClassId}
                                onChange={(e) => setTransferModal((prev) => ({ ...prev, newClassId: e.target.value }))}
                            >
                                {classes.map((c) => {
                                    const enrolled = c.students_count ?? (c.students ? c.students.length : 0);
                                    const maxCap = c.max_capacity || 45;
                                    const isFull = enrolled >= maxCap;
                                    return (
                                        <option key={c.id} value={c.id} disabled={isFull}>
                                            {c.name} ({c.room || 'Room TBA'}) — {enrolled}/{maxCap}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                    </div>
                )}
            </StandardModal>

            {/* =========================================================
                STUDENT INHERITED TIMETABLE PREVIEW MODAL (STANDARD GREEN MODAL)
               ========================================================= */}
            <StandardModal
                isOpen={Boolean(schedulePreviewModal.isOpen && schedulePreviewModal.student)}
                onClose={() => setSchedulePreviewModal({ isOpen: false, student: null, classInfo: null, schedules: [], loading: false })}
                maxWidthClass="max-w-2xl"
                icon={CalendarCheck}
                title={schedulePreviewModal.student ? `${schedulePreviewModal.student.name}'s Schedule` : 'Student Schedule'}
                subtitle={`Classroom: ${schedulePreviewModal.classInfo?.name || 'Assigned Classroom'} • ${schedulePreviewModal.classInfo?.room || 'Room TBA'}`}
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setSchedulePreviewModal({ isOpen: false, student: null, classInfo: null, schedules: [], loading: false })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            <Printer size={14} />
                            <span>Print Student Schedule</span>
                        </button>
                    </>
                }
            >
                {schedulePreviewModal.loading ? (
                    <div className="text-center py-12">
                        <div className="spinner mx-auto mb-3"></div>
                        <div className="text-xs text-slate-500">Loading classroom schedule...</div>
                    </div>
                ) : schedulePreviewModal.schedules.length === 0 ? (
                    <div className="text-center py-12">
                        <Clock size={36} className="mx-auto text-slate-300 mb-2" />
                        <div className="font-bold text-slate-800 text-sm">No Subjects Plotted Yet</div>
                        <div className="text-xs text-slate-500 mt-1">
                            Once subjects are scheduled for this classroom, the student will see them automatically.
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day) => {
                            const dayClasses = schedulePreviewModal.schedules
                                .filter((s) => s.day_of_week === day)
                                .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

                            if (dayClasses.length === 0) return null;

                            return (
                                <div key={day} className="border border-slate-200 rounded-xl overflow-hidden">
                                    <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-100 font-extrabold text-xs text-emerald-900 flex justify-between">
                                        <span>{day}</span>
                                        <span className="text-emerald-700">{dayClasses.length} session(s)</span>
                                    </div>
                                    <div className="p-3 space-y-2">
                                        {dayClasses.map((item, idx) => (
                                            <div key={item.id} className="flex justify-between items-center p-2.5 bg-slate-50/70 rounded-lg border-l-4 border-emerald-600">
                                                <div>
                                                    <span className="font-bold text-xs text-slate-900">
                                                        #{idx + 1} &bull; {item.subject?.name || item.subject?.code}
                                                    </span>
                                                    <div className="text-[11px] text-slate-500 flex gap-3 mt-0.5">
                                                        <span>Teacher: <strong className={item.teacher?.name ? 'text-slate-700' : 'text-amber-600'}>{item.teacher?.name || 'TBA'}</strong></span>
                                                        <span>Room: <strong>{item.room || schedulePreviewModal.classInfo?.room || 'TBA'}</strong></span>
                                                    </div>
                                                </div>
                                                <span className="text-xs font-bold font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md">
                                                    {formatTime12h(item.start_time)} – {formatTime12h(item.end_time)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </StandardModal>

            {/* =========================================================
                EDIT STUDENT INFORMATION MODAL (STANDARD GREEN MODAL)
               ========================================================= */}
            <StandardModal
                isOpen={Boolean(editModal.isOpen && editModal.student)}
                onClose={() => setEditModal({ isOpen: false, student: null, name: '', lrn: '', email: '', school_class_id: '', strand: '', account_status: 'active' })}
                maxWidthClass="max-w-md"
                icon={Edit3}
                title="Edit Student Details"
                subtitle="Update learner profile and classroom enrollment"
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setEditModal({ isOpen: false, student: null, name: '', lrn: '', email: '', school_class_id: '', strand: '', account_status: 'active' })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="editStudentForm"
                            className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 cursor-pointer"
                        >
                            Save Changes
                        </button>
                    </>
                }
            >
                <form id="editStudentForm" onSubmit={handleSaveEdit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Student ID (Auto-Generated)</label>
                        <input
                            type="text"
                            className="w-full px-3.5 py-2 text-xs font-mono bg-slate-100 border border-slate-200 rounded-xl text-slate-600 outline-none cursor-not-allowed"
                            value={editModal.lrn}
                            readOnly
                            disabled
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                        <input
                            type="text"
                            className="w-full px-3.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            value={editModal.name}
                            onChange={(e) => setEditModal((prev) => ({ ...prev, name: e.target.value }))}
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Login Email *</label>
                        <input
                            type="email"
                            className="w-full px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            value={editModal.email}
                            onChange={(e) => setEditModal((prev) => ({ ...prev, email: e.target.value }))}
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Classroom</label>
                        <select
                            className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            value={editModal.school_class_id || ''}
                            onChange={(e) => setEditModal((prev) => ({ ...prev, school_class_id: e.target.value }))}
                        >
                            <option value="">Unassigned (No Active Classroom)</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} ({c.room || 'Room TBA'})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Enrollment Status</label>
                        <select
                            className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                            value={editModal.account_status}
                            onChange={(e) => setEditModal((prev) => ({ ...prev, account_status: e.target.value }))}
                        >
                            <option value="active">Enrolled (Active)</option>
                            <option value="transferred">Transferred Out</option>
                            <option value="dropped">Dropped / Inactive</option>
                            <option value="suspended">Suspended</option>
                        </select>
                    </div>
                </form>
            </StandardModal>

            {/* Classroom Details Popup Modal (Overview | Student Profiles | Classroom Timetable) */}
            <ClassroomDetailsModal
                isOpen={Boolean(selectedDetailsClassroom)}
                onClose={() => setSelectedDetailsClassroom(null)}
                classroom={
                    selectedDetailsClassroom
                        ? (classes.find((c) => Number(c.id) === Number(selectedDetailsClassroom.id)) || selectedDetailsClassroom)
                        : null
                }
                students={students}
                schedules={schedules}
                classes={classes}
                subjects={subjects}
                teachers={teachers}
                onRefreshData={refreshClassesAndStudents}
                onEnrollStudent={(classId) => {
                    setSelectedDetailsClassroom(null);
                    handleEnrollToSection(classId);
                }}
                onEditStudent={(s) => handleOpenEdit(s)}
                onTransferStudent={(s) => handleOpenTransfer(s)}
                onResetStudentPassword={(s) => handleResetPassword(s)}
                onPreviewStudentSchedule={(s) => handleOpenSchedulePreview(s)}
                onOpenFullClassroomPage={(classId) => navigateToClassroom(classId, 'settings')}
            />

            <ConfirmationModal
                isOpen={confirmAction.isOpen}
                onClose={() => !confirmAction.isLoading && setConfirmAction(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmAction.onConfirm}
                title={confirmAction.title}
                message={confirmAction.message}
                confirmLabel={confirmAction.confirmLabel}
                confirmVariant={confirmAction.confirmVariant}
                isLoading={confirmAction.isLoading}
            />
        </div>
    );
}
