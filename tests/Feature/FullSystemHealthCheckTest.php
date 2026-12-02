<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class FullSystemHealthCheckTest extends TestCase
{
    use RefreshDatabase;

    private User $superAdmin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->superAdmin = User::create([
            'name' => 'Super Administrator',
            'email' => 'superadmin@srnhs.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'admin_tier' => 'super_admin',
            'account_status' => 'active',
        ]);
    }

    public function test_all_public_and_spa_web_routes_respond_cleanly(): void
    {
        $this->get('/')->assertStatus(200);
        $this->get('/portal/srnhs-admin')->assertStatus(200);
        $this->get('/portal/srnhs-faculty')->assertStatus(200);
        $this->get('/portal/srnhs-student')->assertStatus(200);
        $this->get('/admin/dashboard')->assertStatus(200);
        $this->get('/admin/settings')->assertStatus(200);

        $this->getJson('/api/v1/public/landing-data')->assertStatus(200)->assertJsonPath('success', true);
        $this->getJson('/api/v1/public/portal-status')->assertStatus(200)->assertJsonPath('success', true);
    }

    public function test_complete_end_to_end_crud_across_all_modules(): void
    {
        $this->actingAs($this->superAdmin);

        // 1. Subjects CRUD
        $subjCreate = $this->postJson('/api/v1/subjects', [
            'code' => 'HC-MATH-10',
            'name' => 'Health Check Mathematics 10',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Learning Area',
            'weekly_hours' => 4,
            'grade_levels' => [10],
        ])->assertStatus(201);
        $subjectId = $subjCreate->json('data.id');

        $this->getJson('/api/v1/subjects')->assertStatus(200);
        $this->getJson("/api/v1/subjects/{$subjectId}")->assertStatus(200);
        $this->putJson("/api/v1/subjects/{$subjectId}", [
            'code' => 'HC-MATH-10',
            'name' => 'Health Check Mathematics 10 Updated',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Learning Area',
            'weekly_hours' => 4,
            'grade_levels' => [10],
        ])->assertStatus(200);

        // 2. Teachers CRUD
        $teacherCreate = $this->postJson('/api/v1/teachers', [
            'name' => 'Health Check Teacher',
            'email' => 'hc.teacher@srnhs.edu.ph',
            'contact_number' => '+63 917 123 4567',
            'password' => 'password123',
            'position' => 'Teacher II',
            'specialization' => 'Mathematics',
            'department' => 'JHS',
            'assigned_grade_level' => 10,
            'qualified_subject_ids' => [$subjectId],
        ])->assertStatus(201);
        $teacherId = $teacherCreate->json('data.id');
        $this->assertMatchesRegularExpression('/^TCH-HE-\d{6}-\d{2,}$/', $teacherCreate->json('data.uuid'));

        $this->getJson('/api/v1/teachers')->assertStatus(200);
        $this->getJson("/api/v1/teachers/{$teacherId}")->assertStatus(200);
        $this->putJson("/api/v1/teachers/{$teacherId}", [
            'name' => 'Health Check Teacher Updated',
            'contact_number' => '+63 918 555 1234',
        ])->assertStatus(200);

        // 3. Classes CRUD
        $classCreate = $this->postJson('/api/v1/classes', [
            'name' => 'Grade 10 - Mabini',
            'grade_level' => 10,
            'section' => 'Mabini',
            'room' => 'Room 305',
            'adviser_id' => $teacherId,
            'max_capacity' => 45,
            'shift' => 'Whole Day Shift',
        ])->assertStatus(201);
        $classId = $classCreate->json('data.id');

        $this->getJson('/api/v1/classes')->assertStatus(200);
        $this->getJson("/api/v1/classes/{$classId}")->assertStatus(200);
        $this->putJson("/api/v1/classes/{$classId}", [
            'room' => 'Room 306',
        ])->assertStatus(200);

        // 4. Schedules CRUD + Conflict Check
        $this->postJson('/api/v1/schedules/check-conflict', [
            'teacher_id' => $teacherId,
            'school_class_id' => $classId,
            'day_of_week' => 'Monday',
            'start_time' => '08:00',
            'end_time' => '09:00',
            'room' => 'Room 306',
        ])->assertStatus(200)->assertJsonPath('has_conflict', false);

        $schedCreate = $this->postJson('/api/v1/schedules', [
            'teacher_id' => $teacherId,
            'subject_id' => $subjectId,
            'school_class_id' => $classId,
            'day_of_week' => 'Monday',
            'start_time' => '08:00',
            'end_time' => '09:00',
            'room' => 'Room 306',
            'session_type' => 'lecture',
        ])->assertStatus(201);
        $scheduleId = $schedCreate->json('data.id');

        $this->getJson('/api/v1/schedules')->assertStatus(200);
        $this->putJson("/api/v1/schedules/{$scheduleId}", [
            'teacher_id' => $teacherId,
            'subject_id' => $subjectId,
            'school_class_id' => $classId,
            'day_of_week' => 'Monday',
            'start_time' => '08:00',
            'end_time' => '09:30',
            'room' => 'Room 306',
        ])->assertStatus(200);

        // 5. Section Breaks CRUD
        $breakCreate = $this->postJson('/api/v1/section-breaks', [
            'school_class_id' => $classId,
            'name' => 'Morning Recess',
            'break_type' => 'morning',
            'days_of_week' => ['Monday'],
            'start_time' => '10:00',
            'end_time' => '10:30',
        ])->assertStatus(201);
        $breakId = $breakCreate->json('data.0.id') ?? $breakCreate->json('data.id');
        $this->getJson('/api/v1/section-breaks')->assertStatus(200);
        if ($breakId) {
            $this->deleteJson("/api/v1/section-breaks/{$breakId}")->assertStatus(200);
        }

        // 6. Students CRUD + Duplicate Check + Enroll + Status + Reset Credentials + Schedule
        $this->postJson('/api/v1/students/check-duplicate', [
            'email' => 'hc.student@srnhs.edu.ph',
        ])->assertStatus(200)->assertJsonPath('exists', false);

        $studentCreate = $this->postJson('/api/v1/students/provision', [
            'name' => 'Health Check Student',
            'email' => 'hc.student@srnhs.edu.ph',
        ])->assertStatus(201);
        $studentId = $studentCreate->json('student.id');
        $this->assertMatchesRegularExpression('/^STU-HE-\d{6}-\d{2,}$/', $studentCreate->json('student.uuid'));

        // Enroll unassigned student into class
        $this->postJson("/api/v1/classes/{$classId}/enroll", [
            'student_ids' => [$studentId],
        ])->assertStatus(200);

        $this->getJson('/api/v1/students')->assertStatus(200);
        $this->getJson("/api/v1/students/{$studentId}")->assertStatus(200);
        $this->getJson("/api/v1/students/{$studentId}/schedule")->assertStatus(200);

        $this->putJson("/api/v1/students/{$studentId}/status", [
            'account_status' => 'transferred',
        ])->assertStatus(200)->assertJsonPath('student.enrollment_status', 'transferred');

        $this->putJson("/api/v1/students/{$studentId}", [
            'name' => 'Health Check Student Updated',
            'account_status' => 'active',
        ])->assertStatus(200)->assertJsonPath('student.enrollment_status', 'active');

        $this->postJson("/api/v1/students/{$studentId}/reset-credentials")
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        // 7. Reports, Workload Monitoring, Notifications, School Years
        $this->getJson('/api/v1/reports/schedules')->assertStatus(200);
        $this->getJson('/api/v1/reports/performance-summary')->assertStatus(200);
        $this->getJson('/api/v1/workload-monitoring')->assertStatus(200);
        $this->getJson('/api/v1/notifications')->assertStatus(200);
        $this->getJson('/api/v1/school-years')->assertStatus(200);

        // 8. Admin Settings & Sub-Admin CRUD
        $this->getJson('/api/v1/admin-settings')->assertStatus(200);
        $subCreate = $this->postJson('/api/v1/sub-admins', [
            'name' => 'HC Sub Admin',
            'email' => 'hc.subadmin@srnhs.edu.ph',
            'password' => 'password123',
        ])->assertStatus(201);
        $subId = $subCreate->json('data.id');
        $this->putJson("/api/v1/sub-admins/{$subId}/status", ['account_status' => 'suspended'])->assertStatus(200);
        $this->deleteJson("/api/v1/sub-admins/{$subId}")->assertStatus(200);

        // 9. Clean up deletions (Schedule, Student, Class, Teacher, Subject)
        $this->deleteJson("/api/v1/schedules/{$scheduleId}")->assertStatus(200);
        $this->deleteJson("/api/v1/students/{$studentId}")->assertStatus(200);
        $this->deleteJson("/api/v1/classes/{$classId}")->assertStatus(200);
        $this->deleteJson("/api/v1/teachers/{$teacherId}")->assertStatus(200);
        $this->deleteJson("/api/v1/subjects/{$subjectId}")->assertStatus(200);
    }
}
