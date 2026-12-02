import apiClient from './axios';

export const srnhsApi = {
    // Public Landing Page & Sandbox Endpoints
    getLandingData: async () => {
        const res = await apiClient.get('/public/landing-data');
        return res.data.data;
    },
    testSandboxConflict: async (data) => {
        const res = await apiClient.post('/public/check-conflict', data);
        return res.data;
    },
    lookupStudentLrn: async (lrn) => {
        const res = await apiClient.get('/public/lookup-lrn', { params: { lrn } });
        return res.data;
    },

    // Isolated Portal Authentication Endpoints
    loginAdmin: async (credentials) => {
        const res = await apiClient.post('/auth/portal/admin/login', credentials);
        return res.data;
    },
    loginTeacher: async (credentials) => {
        const res = await apiClient.post('/auth/portal/teacher/login', credentials);
        return res.data;
    },
    loginStudent: async (credentials) => {
        const res = await apiClient.post('/auth/portal/student/login', credentials);
        return res.data;
    },
    login: async (credentials) => {
        const role = credentials?.expected_role;
        if (role && ['admin', 'teacher', 'student'].includes(role)) {
            const res = await apiClient.post(`/auth/portal/${role}/login`, {
                email: credentials.email,
                password: credentials.password,
            });
            return res.data;
        }
        const res = await apiClient.post('/auth/login', credentials);
        return res.data;
    },
    logout: async () => {
        const res = await apiClient.post('/auth/logout');
        return res.data;
    },
    getCurrentUser: async () => {
        try {
            const res = await apiClient.get('/auth/me');
            return res.data.user;
        } catch (err) {
            return null;
        }
    },
    switchDemoUser: async (role) => {
        const res = await apiClient.post('/auth/switch-demo-user', { role });
        return res.data;
    },

    // Teacher Management
    getTeachers: async (params = {}) => {
        const res = await apiClient.get('/teachers', { params });
        return res.data.data;
    },
    createTeacher: async (data) => {
        const res = await apiClient.post('/teachers', data);
        return res.data;
    },
    updateTeacher: async (id, data) => {
        const res = await apiClient.put(`/teachers/${id}`, data);
        return res.data;
    },
    deleteTeacher: async (id) => {
        const res = await apiClient.delete(`/teachers/${id}`);
        return res.data;
    },

    // Classes / Sections
    getClasses: async (params = {}) => {
        const res = await apiClient.get('/classes', { params });
        return res.data.data;
    },
    getClassDetails: async (id) => {
        const res = await apiClient.get(`/classes/${id}`);
        return res.data.data;
    },
    createClass: async (data) => {
        const res = await apiClient.post('/classes', data);
        return res.data;
    },
    updateClass: async (id, data) => {
        const res = await apiClient.put(`/classes/${id}`, data);
        return res.data;
    },
    deleteClass: async (id) => {
        const res = await apiClient.delete(`/classes/${id}`);
        return res.data;
    },
    enrollStudentsInClass: async (classId, data) => {
        const res = await apiClient.post(`/classes/${classId}/enroll`, data);
        return res.data;
    },

    // Subjects Masterlist & School Years
    getSubjects: async (params = {}) => {
        const res = await apiClient.get('/subjects', { params });
        return res.data.data;
    },
    getSubjectsPaginated: async (params = {}) => {
        const res = await apiClient.get('/subjects', { params: { ...params, paginate: 1 } });
        return res.data;
    },
    getSubject: async (id) => {
        const res = await apiClient.get(`/subjects/${id}`);
        return res.data.data;
    },
    createSubject: async (data) => {
        const res = await apiClient.post('/subjects', data);
        return res.data;
    },
    updateSubject: async (id, data) => {
        const res = await apiClient.put(`/subjects/${id}`, data);
        return res.data;
    },
    deleteSubject: async (id) => {
        const res = await apiClient.delete(`/subjects/${id}`);
        return res.data;
    },
    getSchoolYears: async () => {
        const res = await apiClient.get('/school-years');
        return res.data;
    },
    getActiveSchoolYear: async () => {
        const res = await apiClient.get('/school-years');
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        return list.find((sy) => sy.is_active) || list[0] || null;
    },
    updateSchoolYear: async (id, data) => {
        const res = await apiClient.put(`/school-years/${id}`, data);
        return res.data;
    },

    // Teaching Loads
    getTeachingLoads: async (params = {}) => {
        const res = await apiClient.get('/teaching-loads', { params });
        return res.data.data;
    },
    createTeachingLoad: async (data) => {
        const res = await apiClient.post('/teaching-loads', data);
        return res.data;
    },
    deleteTeachingLoad: async (id) => {
        const res = await apiClient.delete(`/teaching-loads/${id}`);
        return res.data;
    },

    // Schedules & Conflict Detection
    getSchedules: async (params = {}) => {
        const res = await apiClient.get('/schedules', { params });
        return res.data.data;
    },
    checkConflict: async (data) => {
        const res = await apiClient.post('/schedules/check-conflict', data);
        return res.data.data;
    },
    createSchedule: async (data) => {
        const res = await apiClient.post('/schedules', data);
        return res.data;
    },
    updateSchedule: async (id, data) => {
        const res = await apiClient.put(`/schedules/${id}`, data);
        return res.data;
    },
    deleteSchedule: async (id) => {
        const res = await apiClient.delete(`/schedules/${id}`);
        return res.data;
    },

    // Dynamic Section Breaks
    getSectionBreaks: async (params = {}) => {
        const res = await apiClient.get('/section-breaks', { params });
        return res.data.data;
    },
    createSectionBreak: async (data) => {
        const res = await apiClient.post('/section-breaks', data);
        return res.data;
    },
    updateSectionBreak: async (id, data) => {
        const res = await apiClient.put(`/section-breaks/${id}`, data);
        return res.data;
    },
    deleteSectionBreak: async (id) => {
        const res = await apiClient.delete(`/section-breaks/${id}`);
        return res.data;
    },

    // Workload Monitoring & Notification Logs
    getWorkloadOverview: async (params = {}) => {
        const res = await apiClient.get('/workload-monitoring', { params });
        return res.data.data;
    },
    getNotifications: async (params = {}) => {
        const res = await apiClient.get('/notifications', { params });
        return res.data.data;
    },

    // Teacher Portal
    getTeacherLoads: async () => {
        const res = await apiClient.get('/teacher-portal/my-loads');
        return res.data;
    },
    getTeacherSchedule: async () => {
        const res = await apiClient.get('/teacher-portal/my-schedule');
        return res.data;
    },
    getTeacherStudents: async (params = {}) => {
        const res = await apiClient.get('/teacher-portal/my-students', { params });
        return res.data;
    },

    // Student Portal
    getStudentSchedule: async () => {
        const res = await apiClient.get('/student-portal/my-schedule');
        return res.data;
    },

    // Student Account Provisioning & Verification (Admin Portal)
    getStudents: async (params = {}) => {
        const res = await apiClient.get('/students', { params });
        return res.data;
    },
    checkStudentDuplicate: async (params = {}) => {
        const res = await apiClient.post('/students/check-duplicate', params);
        return res.data;
    },
    provisionStudent: async (data) => {
        const res = await apiClient.post('/students/provision', data);
        return res.data;
    },
    updateStudentStatus: async (id, data) => {
        const res = await apiClient.put(`/students/${id}/status`, data);
        return res.data;
    },
    updateStudent: async (id, data) => {
        const res = await apiClient.put(`/students/${id}`, data);
        return res.data;
    },
    deleteStudent: async (id) => {
        const res = await apiClient.delete(`/students/${id}`);
        return res.data;
    },
    resetStudentCredentials: async (id) => {
        const res = await apiClient.post(`/students/${id}/reset-credentials`);
        return res.data;
    },
    getAdminStudentSchedule: async (studentId) => {
        const res = await apiClient.get(`/students/${studentId}/schedule`);
        return res.data;
    },

    // First-Time Password Change & Auth Security
    changePassword: async (data) => {
        const res = await apiClient.post('/auth/change-password', data);
        return res.data;
    },

    // Automated Scheduling Generator
    autoGenerateSchedules: async (data = {}) => {
        const res = await apiClient.post('/schedules/auto-generate', data);
        return res.data;
    },

    // Official Institutional Reports
    getSchedulesReport: async (params = {}) => {
        const res = await apiClient.get('/reports/schedules', { params });
        return res.data;
    },
    getPerformanceSummaryReport: async () => {
        const res = await apiClient.get('/reports/performance-summary');
        return res.data;
    },
    getReportsSummary: async ({ report_type = 'schedules', grade_level, school_class_id, teacher_id } = {}) => {
        if (report_type === 'workloads') {
            const res = await apiClient.get('/workload-monitoring');
            let rows = Array.isArray(res.data?.data?.teacher_summaries) ? res.data.data.teacher_summaries : [];
            if (grade_level) {
                rows = rows.filter((t) => Number(t.assigned_grade_level) === Number(grade_level));
            }
            return { success: true, data: rows };
        }
        if (report_type === 'rosters') {
            const res = await apiClient.get('/classes', {
                params: grade_level ? { grade_level } : {},
            });
            let rows = Array.isArray(res.data?.data) ? res.data.data : [];
            if (school_class_id) {
                rows = rows.filter((c) => Number(c.id) === Number(school_class_id));
            }
            return { success: true, data: rows };
        }
        if (report_type === 'subjects') {
            const res = await apiClient.get('/subjects', {
                params: grade_level ? { grade_level } : {},
            });
            return { success: true, data: Array.isArray(res.data?.data) ? res.data.data : [] };
        }
        // Default: 'schedules'
        const res = await apiClient.get('/schedules', {
            params: {
                school_class_id: school_class_id || undefined,
                teacher_id: teacher_id || undefined,
            },
        });
        let rows = Array.isArray(res.data?.data) ? res.data.data : [];
        if (grade_level) {
            rows = rows.filter((s) => Number(s.school_class?.grade_level) === Number(grade_level));
        }
        return { success: true, data: rows };
    },

    // Public Portal Maintenance & Announcement Status
    getPortalStatus: async () => {
        const res = await apiClient.get('/public/portal-status');
        return res.data.data;
    },

    // Super Admin Settings & Sub-Admin Management
    getAdminSettings: async () => {
        const res = await apiClient.get('/admin-settings');
        return res.data.data;
    },
    updateAdminSettings: async (data) => {
        const res = await apiClient.put('/admin-settings', data);
        return res.data;
    },
    createSubAdmin: async (data) => {
        const res = await apiClient.post('/sub-admins', data);
        return res.data;
    },
    updateSubAdminStatus: async (id, account_status) => {
        const res = await apiClient.put(`/sub-admins/${id}/status`, { account_status });
        return res.data;
    },
    deleteSubAdmin: async (id) => {
        const res = await apiClient.delete(`/sub-admins/${id}`);
        return res.data;
    },
};
