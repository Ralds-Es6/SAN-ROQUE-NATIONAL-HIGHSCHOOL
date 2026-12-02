<?php

use App\Http\Controllers\Api\AdminSettingsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\NotificationLogController;
use App\Http\Controllers\Api\PublicLandingController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\SchoolClassController;
use App\Http\Controllers\Api\SchoolYearController;
use App\Http\Controllers\Api\SectionBreakController;
use App\Http\Controllers\Api\StudentPortalController;
use App\Http\Controllers\Api\StudentProvisioningController;
use App\Http\Controllers\Api\SubjectController;
use App\Http\Controllers\Api\TeacherController;
use App\Http\Controllers\Api\TeacherPortalController;
use App\Http\Controllers\Api\TeachingLoadController;
use App\Http\Controllers\Api\WorkloadMonitoringController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| San Roque National High School Automated Scheduling & Operations API
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function () {
    // 0. Public Landing Page & Portal Status Endpoints
    Route::prefix('public')->group(function () {
        Route::get('/landing-data', [PublicLandingController::class, 'index']);
        Route::post('/check-conflict', [PublicLandingController::class, 'checkConflict']);
        Route::get('/lookup-lrn', [PublicLandingController::class, 'lookupLrn']);
        Route::get('/portal-status', [AdminSettingsController::class, 'portalStatus']);
    });

    // 1. Isolated Portal Authentication Endpoints (Each role uses a dedicated private route)
    Route::prefix('auth')->group(function () {
        Route::post('/portal/admin/login', [AuthController::class, 'adminLogin']);
        Route::post('/portal/teacher/login', [AuthController::class, 'teacherLogin']);
        Route::post('/portal/student/login', [AuthController::class, 'studentLogin']);
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/switch-demo-user', [AuthController::class, 'switchDemoUser']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
    });

    // 2. Administrator Read & Student Enrollment Endpoints (Super Admin & Sub-Admin)
    Route::middleware(['role:admin'])->group(function () {
        // Read-only views accessible by both Super Admin and Sub-Admin
        Route::get('teachers', [TeacherController::class, 'index']);
        Route::get('teachers/{teacher}', [TeacherController::class, 'show']);
        Route::get('classes', [SchoolClassController::class, 'index']);
        Route::get('classes/{id}', [SchoolClassController::class, 'show']);
        Route::get('subjects', [SubjectController::class, 'index']);
        Route::get('subjects/{subject}', [SubjectController::class, 'show']);
        Route::get('school-years', [SchoolYearController::class, 'index']);
        Route::get('teaching-loads', [TeachingLoadController::class, 'index']);
        Route::get('teaching-loads/{teaching_load}', [TeachingLoadController::class, 'show']);
        Route::get('schedules', [ScheduleController::class, 'index']);
        Route::get('schedules/{schedule}', [ScheduleController::class, 'show']);
        Route::get('section-breaks', [SectionBreakController::class, 'index']);
        Route::get('section-breaks/{section_break}', [SectionBreakController::class, 'show']);

        // Student Enrollment Assistant actions (allowed for Sub-Admin & Super Admin)
        Route::post('students/check-duplicate', [StudentProvisioningController::class, 'checkDuplicate']);
        Route::post('students/provision', [StudentProvisioningController::class, 'provision']);
        Route::post('students', [StudentProvisioningController::class, 'provision']);
        Route::post('classes/{id}/enroll', [SchoolClassController::class, 'enrollStudents']);
        Route::get('students/{student}', [StudentProvisioningController::class, 'show']);
        Route::get('students/{student}/schedule', [StudentProvisioningController::class, 'getStudentSchedule']);

        // Academic & Scheduling Reports, Workload & Notifications (read-only)
        Route::get('reports/schedules', [ReportController::class, 'schedulesReport']);
        Route::get('reports/performance-summary', [ReportController::class, 'performanceSummary']);
        Route::get('workload-monitoring', [WorkloadMonitoringController::class, 'index']);
        Route::get('notifications', [NotificationLogController::class, 'index']);
    });

    // 2.5. Super Administrator Exclusive Management & Settings Endpoints
    Route::middleware(['role:admin', 'super_admin'])->group(function () {
        // Admin Settings: Portal Maintenance, Dynamic Login Notice, Sub-Admin Management
        Route::get('admin-settings', [AdminSettingsController::class, 'index']);
        Route::put('admin-settings', [AdminSettingsController::class, 'updateSettings']);
        Route::post('sub-admins', [AdminSettingsController::class, 'storeSubAdmin']);
        Route::put('sub-admins/{user}/status', [AdminSettingsController::class, 'updateSubAdminStatus']);
        Route::delete('sub-admins/{user}', [AdminSettingsController::class, 'deleteSubAdmin']);

        // Teachers, Classes, Subjects, School Years, Teaching Loads mutations
        Route::post('teachers', [TeacherController::class, 'store']);
        Route::put('teachers/{teacher}', [TeacherController::class, 'update']);
        Route::delete('teachers/{teacher}', [TeacherController::class, 'destroy']);
        Route::post('classes', [SchoolClassController::class, 'store']);
        Route::put('classes/{id}', [SchoolClassController::class, 'update']);
        Route::delete('classes/{id}', [SchoolClassController::class, 'destroy']);
        Route::post('subjects', [SubjectController::class, 'store']);
        Route::put('subjects/{subject}', [SubjectController::class, 'update']);
        Route::delete('subjects/{subject}', [SubjectController::class, 'destroy']);
        Route::put('school-years/{schoolYear}', [SchoolYearController::class, 'update']);
        Route::post('teaching-loads', [TeachingLoadController::class, 'store']);
        Route::put('teaching-loads/{teaching_load}', [TeachingLoadController::class, 'update']);
        Route::delete('teaching-loads/{teaching_load}', [TeachingLoadController::class, 'destroy']);

        // Schedule & Section Break mutations
        Route::post('schedules/check-conflict', [ScheduleController::class, 'checkConflict']);
        Route::post('schedules/auto-generate', [ScheduleController::class, 'autoGenerate']);
        Route::post('schedules', [ScheduleController::class, 'store']);
        Route::put('schedules/{schedule}', [ScheduleController::class, 'update']);
        Route::delete('schedules/{schedule}', [ScheduleController::class, 'destroy']);
        Route::post('section-breaks', [SectionBreakController::class, 'store']);
        Route::put('section-breaks/{section_break}', [SectionBreakController::class, 'update']);
        Route::delete('section-breaks/{section_break}', [SectionBreakController::class, 'destroy']);

        // Existing Student edits, status changes, credential resets, and deletions
        Route::put('students/{student}', [StudentProvisioningController::class, 'update']);
        Route::delete('students/{student}', [StudentProvisioningController::class, 'destroy']);
        Route::put('students/{student}/status', [StudentProvisioningController::class, 'updateStatus']);
        Route::post('students/{student}/reset-credentials', [StudentProvisioningController::class, 'resetCredentials']);
    });

    // Shared Student Directory Endpoint (Admin views all, Teachers view only their assigned classes)
    Route::middleware(['role:admin,teacher'])->group(function () {
        Route::get('students', [StudentProvisioningController::class, 'index']);
    });

    // 3. Teacher Portal Endpoints (Strictly role:teacher)
    Route::middleware(['role:teacher'])->prefix('teacher-portal')->group(function () {
        Route::get('/my-loads', [TeacherPortalController::class, 'myLoads']);
        Route::get('/my-schedule', [TeacherPortalController::class, 'mySchedule']);
        Route::get('/my-students', [TeacherPortalController::class, 'myStudents']);
    });

    // 4. Student Portal Endpoints (Strictly role:student)
    Route::middleware(['role:student'])->prefix('student-portal')->group(function () {
        Route::get('/my-schedule', [StudentPortalController::class, 'mySchedule']);
    });
});
