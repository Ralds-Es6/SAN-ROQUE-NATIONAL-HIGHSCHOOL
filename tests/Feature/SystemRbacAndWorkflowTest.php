<?php

namespace Tests\Feature;

use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class SystemRbacAndWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $adminUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->adminUser = User::create([
            'name' => 'System Administrator',
            'email' => 'admin@sanroque.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'admin',
        ]);
    }

    public function test_admin_creates_teacher_and_student_with_auto_generated_uuid_identity(): void
    {
        // 1. Admin creates Teacher without manual employee_id -> UUID auto-generated
        $teacherResponse = $this->actingAs($this->adminUser)->postJson('/api/v1/teachers', [
            'name' => 'Juan Dela Cruz',
            'email' => 'juan.teacher@sanroque.edu.ph',
            'password' => 'password123',
            'department' => 'JHS',
            'specialization' => 'Mathematics',
            'assigned_grade_level' => 10,
        ]);

        $teacherResponse->assertStatus(201);
        $teacherData = $teacherResponse->json('data');
        $this->assertNotEmpty($teacherData['uuid']);
        $this->assertMatchesRegularExpression('/^TCH-JU-\d{6}-\d{2,}$/', $teacherData['uuid']);
        $this->assertEquals($teacherData['uuid'], $teacherData['employee_id']);

        // 2. Admin creates Student without manual LRN and without initial classroom -> standardized ID auto-generated, unassigned
        $studentResponse = $this->actingAs($this->adminUser)->postJson('/api/v1/students', [
            'name' => 'Maria Clara',
            'email' => 'maria.clara@sanroque.edu.ph',
        ]);

        $studentResponse->assertStatus(201);
        $studentData = $studentResponse->json('student');
        $this->assertNotEmpty($studentData['uuid']);
        $this->assertMatchesRegularExpression('/^STU-MA-\d{6}-\d{2,}$/', $studentData['uuid']);
        $this->assertNull($studentData['school_class_id']);
    }

    public function test_end_to_end_workflow_admin_manages_teacher_monitors_student_views(): void
    {
        // STEP 1 & 2: Admin creates Teacher, Student (unassigned), Classroom, and Subject
        $teacherRes = $this->actingAs($this->adminUser)->postJson('/api/v1/teachers', [
            'name' => 'Prof. Elena Santos',
            'email' => 'elena.santos@sanroque.edu.ph',
            'password' => 'password123',
            'department' => 'JHS',
            'specialization' => 'Mathematics',
            'assigned_grade_level' => 10,
        ])->assertStatus(201);
        $teacherId = $teacherRes->json('data.id');
        $teacherUser = User::where('email', 'elena.santos@sanroque.edu.ph')->firstOrFail();

        $studentRes = $this->actingAs($this->adminUser)->postJson('/api/v1/students', [
            'name' => 'Carlos Reyes',
            'email' => 'carlos.reyes@sanroque.edu.ph',
        ])->assertStatus(201);
        $studentId = $studentRes->json('student.id');
        $studentUser = User::findOrFail($studentRes->json('student.user_id'));

        // Unassigned Student checks timetable -> receives empty state, no error, no foreign schedule
        $unassignedScheduleRes = $this->actingAs($studentUser)->getJson('/api/v1/student-portal/my-schedule');
        $unassignedScheduleRes->assertStatus(200)
            ->assertJsonPath('has_enrollment', false)
            ->assertJsonPath('class_info', null)
            ->assertJsonCount(0, 'data');

        // Admin creates Classroom A and Classroom B
        $classARes = $this->actingAs($this->adminUser)->postJson('/api/v1/classes', [
            'name' => 'Grade 10 - Rizal',
            'grade_level' => 10,
            'section' => 'Rizal',
            'room' => 'Room 101',
            'max_capacity' => 45,
        ])->assertStatus(201);
        $classAId = $classARes->json('data.id');

        $classBRes = $this->actingAs($this->adminUser)->postJson('/api/v1/classes', [
            'name' => 'Grade 10 - Bonifacio',
            'grade_level' => 10,
            'section' => 'Bonifacio',
            'room' => 'Room 102',
            'max_capacity' => 45,
        ])->assertStatus(201);
        $classBId = $classBRes->json('data.id');

        // Create another student in Classroom B (unassigned to Prof. Elena)
        $this->actingAs($this->adminUser)->postJson('/api/v1/students', [
            'name' => 'Other Student',
            'email' => 'other.student@sanroque.edu.ph',
            'school_class_id' => $classBId,
        ])->assertStatus(201);

        // Admin creates Subject
        $subjectRes = $this->actingAs($this->adminUser)->postJson('/api/v1/subjects', [
            'code' => 'ADV-MATH-10',
            'name' => 'Advanced Mathematics 10',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Core',
            'grade_levels' => [10],
            'grade_level' => 10,
            'department' => 'JHS',
            'required_hours' => 4,
            'color' => '#059669',
        ])->assertStatus(201);
        $subjectId = $subjectRes->json('data.id');

        // Admin updates Teacher to authorize subject
        $this->actingAs($this->adminUser)->putJson("/api/v1/teachers/{$teacherId}", [
            'qualified_subject_ids' => [$subjectId],
        ])->assertStatus(200);

        // STEP 3: Admin enrolls Carlos into Classroom A
        $enrollRes = $this->actingAs($this->adminUser)->postJson("/api/v1/classes/{$classAId}/enroll", [
            'student_ids' => [$studentId],
        ]);
        $enrollRes->assertStatus(200)
            ->assertJsonPath('enrolled_count', 1);

        // Prevent duplicate active enrollment in the same classroom
        $duplicateEnrollRes = $this->actingAs($this->adminUser)->postJson("/api/v1/classes/{$classAId}/enroll", [
            'student_ids' => [$studentId],
        ]);
        $duplicateEnrollRes->assertStatus(422);

        // Prevent unintended enrollment in a second active classroom without explicit transfer
        $crossEnrollRes = $this->actingAs($this->adminUser)->postJson("/api/v1/classes/{$classBId}/enroll", [
            'student_ids' => [$studentId],
        ]);
        $crossEnrollRes->assertStatus(422);

        // STEP 4: Admin configures schedule for Classroom A with Prof. Elena and Mathematics 10
        $scheduleRes = $this->actingAs($this->adminUser)->postJson('/api/v1/schedules', [
            'school_class_id' => $classAId,
            'subject_id' => $subjectId,
            'teacher_id' => $teacherId,
            'day_of_week' => 'Monday',
            'start_time' => '08:00',
            'end_time' => '09:00',
            'room' => 'Room 101',
        ]);
        $scheduleRes->assertStatus(201);
        $scheduleId = $scheduleRes->json('data.id');

        // STEP 5: Teacher accesses assigned classes and monitors only assigned students
        $teacherLoadsRes = $this->actingAs($teacherUser)->getJson('/api/v1/teacher-portal/my-loads');
        $teacherLoadsRes->assertStatus(200)
            ->assertJsonCount(1, 'assignments');

        $teacherStudentsRes = $this->actingAs($teacherUser)->getJson('/api/v1/teacher-portal/my-students');
        $teacherStudentsRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $studentId);

        // Teacher filters students by schedule_id
        $filteredBySchedule = $this->actingAs($teacherUser)->getJson("/api/v1/teacher-portal/my-students?schedule_id={$scheduleId}");
        $filteredBySchedule->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $studentId);

        // Teacher tries to filter by unassigned Classroom B -> returns 0 students (never exposes Other Student)
        $unassignedClassFilter = $this->actingAs($teacherUser)->getJson("/api/v1/teacher-portal/my-students?school_class_id={$classBId}");
        $unassignedClassFilter->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // STEP 6: Student accesses personal timetable
        $studentScheduleRes = $this->actingAs($studentUser)->getJson('/api/v1/student-portal/my-schedule');
        $studentScheduleRes->assertStatus(200)
            ->assertJsonPath('has_enrollment', true)
            ->assertJsonPath('class_info.id', $classAId)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.subject.name', 'Advanced Mathematics 10')
            ->assertJsonPath('data.0.teacher.name', 'Prof. Elena Santos')
            ->assertJsonPath('data.0.day_of_week', 'Monday');
    }

    public function test_strict_role_restrictions_for_student_and_teacher(): void
    {
        $teacher = Teacher::create([
            'name' => 'Teacher One',
            'email' => 't1@sanroque.edu.ph',
            'position' => 'Teacher I',
            'department' => 'JHS',
            'specialization' => 'Science',
            'status' => 'active',
        ]);
        $teacherUser = User::create([
            'name' => 'Teacher One',
            'email' => 't1@sanroque.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'teacher',
            'teacher_id' => $teacher->id,
        ]);

        $studentUser = User::create([
            'name' => 'Student One',
            'email' => 's1@sanroque.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'student',
        ]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'name' => 'Student One',
            'email' => 's1@sanroque.edu.ph',
            'verification_status' => 'verified',
        ]);

        // Student cannot access student creation, teacher management, classroom creation, subject creation, or schedule creation
        $this->actingAs($studentUser)->postJson('/api/v1/students', ['name' => 'Hack User', 'email' => 'hack@sanroque.edu.ph'])->assertStatus(403);
        $this->actingAs($studentUser)->getJson('/api/v1/students')->assertStatus(403);
        $this->actingAs($studentUser)->postJson('/api/v1/classes', ['name' => 'Hack Class', 'grade_level' => 7, 'section' => 'Hack'])->assertStatus(403);
        $this->actingAs($studentUser)->postJson('/api/v1/subjects', ['code' => 'HACK', 'name' => 'Hack', 'grade_level' => 7])->assertStatus(403);
        $this->actingAs($studentUser)->postJson('/api/v1/teachers', ['name' => 'Hack Teacher', 'email' => 'h@sanroque.edu.ph'])->assertStatus(403);
        $this->actingAs($studentUser)->postJson('/api/v1/schedules', [])->assertStatus(403);
        $this->actingAs($studentUser)->getJson('/api/v1/teacher-portal/my-schedule')->assertStatus(403);
        $this->actingAs($studentUser)->postJson('/api/v1/auth/switch-demo-user', ['role' => 'admin'])->assertStatus(403);

        // Teacher cannot create/edit/delete students, teachers, classrooms, subjects, or schedules
        $this->actingAs($teacherUser)->postJson('/api/v1/students', ['name' => 'New Student', 'email' => 'n@sanroque.edu.ph'])->assertStatus(403);
        $this->actingAs($teacherUser)->putJson("/api/v1/students/{$student->id}", ['name' => 'Edited'])->assertStatus(403);
        $this->actingAs($teacherUser)->deleteJson("/api/v1/students/{$student->id}")->assertStatus(403);
        $this->actingAs($teacherUser)->postJson('/api/v1/classes', ['name' => 'New Class', 'grade_level' => 7, 'section' => 'A'])->assertStatus(403);
        $this->actingAs($teacherUser)->postJson('/api/v1/subjects', ['code' => 'SCI', 'name' => 'Science', 'grade_level' => 7])->assertStatus(403);
        $this->actingAs($teacherUser)->postJson('/api/v1/teachers', ['name' => 'Another', 'email' => 'a@sanroque.edu.ph'])->assertStatus(403);
        $this->actingAs($teacherUser)->postJson('/api/v1/schedules', [])->assertStatus(403);
        $this->actingAs($teacherUser)->getJson('/api/v1/student-portal/my-schedule')->assertStatus(403);
        $this->actingAs($teacherUser)->postJson('/api/v1/auth/switch-demo-user', ['role' => 'admin'])->assertStatus(403);

        // Public LRN lookup is disabled
        $this->getJson('/api/v1/public/lookup-lrn?lrn=' . $student->lrn)->assertStatus(403);
    }

    public function test_deleting_classroom_unassigns_students_without_deleting_student_accounts(): void
    {
        $classRes = $this->actingAs($this->adminUser)->postJson('/api/v1/classes', [
            'name' => 'Grade 8 - Mabini',
            'grade_level' => 8,
            'section' => 'Mabini',
            'room' => 'Room 201',
            'max_capacity' => 45,
        ])->assertStatus(201);
        $classId = $classRes->json('data.id');

        $studentRes = $this->actingAs($this->adminUser)->postJson('/api/v1/students', [
            'name' => 'Jose Rizal',
            'email' => 'jose.rizal@sanroque.edu.ph',
            'school_class_id' => $classId,
        ])->assertStatus(201);
        $studentId = $studentRes->json('student.id');

        // Delete classroom
        $this->actingAs($this->adminUser)->deleteJson("/api/v1/classes/{$classId}")
            ->assertStatus(200);

        // Student still exists with school_class_id = null
        $student = Student::find($studentId);
        $this->assertNotNull($student);
        $this->assertNull($student->school_class_id);
        $this->assertNotEmpty($student->uuid);
    }

    public function test_portal_login_enforces_expected_role(): void
    {
        $teacherUser = User::create([
            'name' => 'Faculty Isolated',
            'email' => 'faculty.isolated@sanroque.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'teacher',
        ]);
        $studentUser = User::create([
            'name' => 'Student Isolated',
            'email' => 'student.isolated@sanroque.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'student',
        ]);

        // Legacy login requires expected_role and rejects mismatches
        $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@sanroque.edu.ph',
            'password' => 'password123',
        ])->assertStatus(422);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@sanroque.edu.ph',
            'password' => 'password123',
            'expected_role' => 'student',
        ])->assertStatus(403);

        // Dedicated isolated private login endpoints reject cross-role attempts
        $this->postJson('/api/v1/auth/portal/admin/login', [
            'email' => $teacherUser->email,
            'password' => 'password123',
        ])->assertStatus(403);

        $this->postJson('/api/v1/auth/portal/admin/login', [
            'email' => $studentUser->email,
            'password' => 'password123',
        ])->assertStatus(403);

        $this->postJson('/api/v1/auth/portal/teacher/login', [
            'email' => 'admin@sanroque.edu.ph',
            'password' => 'password123',
        ])->assertStatus(403);

        $this->postJson('/api/v1/auth/portal/student/login', [
            'email' => $teacherUser->email,
            'password' => 'password123',
        ])->assertStatus(403);

        // Matching portal endpoints succeed
        $this->postJson('/api/v1/auth/portal/admin/login', [
            'email' => 'admin@sanroque.edu.ph',
            'password' => 'password123',
        ])->assertStatus(200)->assertJsonPath('user.role', 'admin');

        $this->postJson('/api/v1/auth/portal/teacher/login', [
            'email' => $teacherUser->email,
            'password' => 'password123',
        ])->assertStatus(200)->assertJsonPath('user.role', 'teacher');

        $this->postJson('/api/v1/auth/portal/student/login', [
            'email' => $studentUser->email,
            'password' => 'password123',
        ])->assertStatus(200)->assertJsonPath('user.role', 'student');
    }

    public function test_generated_uuids_are_immutable_on_teacher_and_student_updates(): void
    {
        $teacherRes = $this->actingAs($this->adminUser)->postJson('/api/v1/teachers', [
            'name' => 'Immutable Teacher',
            'email' => 'immutable.t@sanroque.edu.ph',
            'department' => 'JHS',
            'specialization' => 'English',
        ])->assertStatus(201);

        $teacherId = $teacherRes->json('data.id');
        $originalTeacherUuid = $teacherRes->json('data.uuid');

        // Attempt to change uuid and employee_id via update
        $this->actingAs($this->adminUser)->putJson("/api/v1/teachers/{$teacherId}", [
            'name' => 'Immutable Teacher Renamed',
            'uuid' => '00000000-0000-0000-0000-000000000000',
            'employee_id' => 'SPOOFED-ID',
        ])->assertStatus(200);

        $updatedTeacher = Teacher::findOrFail($teacherId);
        $this->assertEquals($originalTeacherUuid, $updatedTeacher->uuid);
        $this->assertEquals($originalTeacherUuid, $updatedTeacher->employee_id);
        $this->assertEquals('Immutable Teacher Renamed', $updatedTeacher->name);

        $studentRes = $this->actingAs($this->adminUser)->postJson('/api/v1/students', [
            'name' => 'Immutable Student',
            'email' => 'immutable.s@sanroque.edu.ph',
        ])->assertStatus(201);

        $studentId = $studentRes->json('student.id');
        $originalStudentUuid = $studentRes->json('student.uuid');

        // Attempt to change uuid and lrn via update
        $this->actingAs($this->adminUser)->putJson("/api/v1/students/{$studentId}", [
            'name' => 'Immutable Student Renamed',
            'uuid' => '11111111-1111-1111-1111-111111111111',
            'lrn' => 'SPOOFED-LRN',
        ])->assertStatus(200);

        $updatedStudent = Student::findOrFail($studentId);
        $this->assertEquals($originalStudentUuid, $updatedStudent->uuid);
        $this->assertEquals($originalStudentUuid, $updatedStudent->lrn);
        $this->assertEquals('Immutable Student Renamed', $updatedStudent->name);
    }

    public function test_workload_overview_calculates_per_day_and_weekly_teaching_loads_without_overload_underload(): void
    {
        $teacherRes = $this->actingAs($this->adminUser)->postJson('/api/v1/teachers', [
            'name' => 'Load Teacher',
            'email' => 'load.teacher@sanroque.edu.ph',
            'department' => 'JHS',
            'specialization' => 'Science',
            'assigned_grade_level' => 7,
        ])->assertStatus(201);
        $teacherId = $teacherRes->json('data.id');

        $classRes = $this->actingAs($this->adminUser)->postJson('/api/v1/classes', [
            'name' => 'Grade 7 - Sampaguita',
            'grade_level' => 7,
            'section' => 'Sampaguita',
            'room' => 'Room 105',
            'max_capacity' => 45,
        ])->assertStatus(201);
        $classId = $classRes->json('data.id');

        $subjectRes = $this->actingAs($this->adminUser)->postJson('/api/v1/subjects', [
            'code' => 'SCI-7-TEST',
            'name' => 'Integrated Science 7',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Core',
            'grade_levels' => [7],
            'grade_level' => 7,
            'department' => 'JHS',
            'required_hours' => 4,
            'color' => '#059669',
        ])->assertStatus(201);
        $subjectId = $subjectRes->json('data.id');

        $this->actingAs($this->adminUser)->putJson("/api/v1/teachers/{$teacherId}", [
            'qualified_subject_ids' => [$subjectId],
        ])->assertStatus(200);

        // Add 2 hours on Monday and 1.5 hours on Tuesday -> 3.5 weekly hours
        $this->actingAs($this->adminUser)->postJson('/api/v1/schedules', [
            'school_class_id' => $classId,
            'subject_id' => $subjectId,
            'teacher_id' => $teacherId,
            'day_of_week' => 'Monday',
            'start_time' => '08:00',
            'end_time' => '10:00',
            'room' => 'Room 105',
        ])->assertStatus(201);

        $this->actingAs($this->adminUser)->postJson('/api/v1/schedules', [
            'school_class_id' => $classId,
            'subject_id' => $subjectId,
            'teacher_id' => $teacherId,
            'day_of_week' => 'Tuesday',
            'start_time' => '10:00',
            'end_time' => '11:30',
            'room' => 'Room 105',
        ])->assertStatus(201);

        $overview = $this->actingAs($this->adminUser)->getJson('/api/v1/workload-monitoring')
            ->assertStatus(200);

        $data = $overview->json('data');
        $this->assertArrayNotHasKey('overloaded_teachers', $data);
        $this->assertArrayNotHasKey('underload_teachers', $data);
        $this->assertEquals(3.5, $data['total_teaching_hours']);

        $summary = collect($data['teacher_summaries'])->firstWhere('id', $teacherId);
        $this->assertNotNull($summary);
        $this->assertEquals(2, $summary['daily_hours']['Monday']);
        $this->assertEquals(1, $summary['daily_classes']['Monday']);
        $this->assertEquals(1.5, $summary['daily_hours']['Tuesday']);
        $this->assertEquals(1, $summary['daily_classes']['Tuesday']);
        $this->assertEquals(3.5, $summary['weekly_hours']);
        $this->assertEquals(2, $summary['weekly_classes']);
    }

    public function test_seeder_accounts_are_loaded_from_env_config_and_skip_when_unset(): void
    {
        $initialUserCount = User::count();

        config([
            'seeders.admin' => [
                'name' => null,
                'email' => null,
                'password' => null,
            ],
            'seeders.teacher' => [
                'name' => null,
                'email' => null,
                'password' => null,
            ],
            'seeders.student' => [
                'name' => null,
                'email' => null,
                'password' => null,
            ],
        ]);

        $this->seed(\Database\Seeders\AyalaDatabaseSeeder::class);

        $this->assertEquals($initialUserCount, User::count());
        $this->assertEquals(0, Teacher::count());
        $this->assertEquals(0, Student::count());

        config([
            'seeders.admin' => [
                'name' => 'Env Admin',
                'email' => 'env.admin@srnhs.edu.ph',
                'password' => 'EnvAdminPass123!',
            ],
            'seeders.teacher' => [
                'name' => 'Env Teacher',
                'email' => 'env.teacher@srnhs.edu.ph',
                'password' => 'EnvTeacherPass123!',
                'employee_id' => 'ENV-T-01',
                'position' => 'Teacher II',
                'specialization' => 'Science',
                'department' => 'JHS',
                'grade_level' => 8,
            ],
            'seeders.student' => [
                'name' => 'Env Student',
                'email' => 'env.student@srnhs.edu.ph',
                'password' => 'EnvStudentPass123!',
                'lrn' => '998877665544',
                'class_name' => 'Grade 8 - Luna',
                'class_section' => 'Luna',
                'class_grade_level' => 8,
                'class_room' => 'Room 108',
            ],
        ]);

        $this->seed(\Database\Seeders\AyalaDatabaseSeeder::class);

        $seededAdmin = User::where('email', 'env.admin@srnhs.edu.ph')->first();
        $seededTeacherUser = User::where('email', 'env.teacher@srnhs.edu.ph')->first();
        $seededStudentUser = User::where('email', 'env.student@srnhs.edu.ph')->first();

        $this->assertNotNull($seededAdmin);
        $this->assertSame('admin', $seededAdmin->role);
        $this->assertTrue(Hash::check('EnvAdminPass123!', $seededAdmin->password));

        $this->assertNotNull($seededTeacherUser);
        $this->assertSame('teacher', $seededTeacherUser->role);
        $this->assertTrue(Hash::check('EnvTeacherPass123!', $seededTeacherUser->password));
        $this->assertDatabaseHas('teachers', [
            'email' => 'env.teacher@srnhs.edu.ph',
            'employee_id' => 'ENV-T-01',
            'department' => 'JHS',
            'assigned_grade_level' => 8,
        ]);

        $this->assertNotNull($seededStudentUser);
        $this->assertSame('student', $seededStudentUser->role);
        $this->assertTrue(Hash::check('EnvStudentPass123!', $seededStudentUser->password));
        $this->assertDatabaseHas('students', [
            'email' => 'env.student@srnhs.edu.ph',
            'lrn' => '998877665544',
        ]);
    }

    public function test_student_enrollment_status_updates_reflect_across_all_endpoints(): void
    {
        $teacherUser = User::create([
            'name' => 'Adviser One',
            'email' => 'adviser.one@srnhs.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'teacher',
            'account_status' => 'active',
        ]);
        $teacher = Teacher::create([
            'user_id' => $teacherUser->id,
            'name' => 'Adviser One',
            'email' => 'adviser.one@srnhs.edu.ph',
            'employee_id' => (string) Str::uuid(),
            'position' => 'Teacher I',
            'specialization' => 'English',
            'department' => 'JHS',
            'assigned_grade_level' => 10,
        ]);
        $schoolClass = SchoolClass::create([
            'name' => 'Grade 10 - Rizal',
            'grade_level' => 10,
            'section' => 'Rizal',
            'room' => 'Room 202',
            'adviser_id' => $teacher->id,
        ]);
        $studentUser = User::create([
            'name' => 'Example Student',
            'email' => 'example.student@srnhs.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'student',
            'account_status' => 'active',
        ]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'school_class_id' => $schoolClass->id,
            'name' => 'Example Student',
            'email' => 'example.student@srnhs.edu.ph',
        ]);

        $this->actingAs($this->adminUser);

        // 1. Update student enrollment status via PUT /api/v1/students/{student}
        $updateRes = $this->putJson("/api/v1/students/{$student->id}", [
            'name' => $student->name,
            'email' => $student->email,
            'school_class_id' => $schoolClass->id,
            'account_status' => 'transferred',
        ]);
        $updateRes->assertStatus(200)
            ->assertJsonPath('student.enrollment_status', 'transferred')
            ->assertJsonPath('student.user.account_status', 'transferred');

        // 2. Verify GET /api/v1/students (Admin) & stats
        $adminList = $this->getJson('/api/v1/students');
        $adminList->assertStatus(200);
        $listedStudent = collect($adminList->json('data'))->firstWhere('id', $student->id);
        $this->assertSame('transferred', $listedStudent['enrollment_status']);
        $this->assertSame('transferred', $listedStudent['user']['account_status']);
        $this->assertSame(0, $adminList->json('stats.enrolled_students'));
        $this->assertSame(1, $adminList->json('stats.transferred_accounts'));

        // 3. Verify GET /api/v1/students/{student} and /schedule
        $this->getJson("/api/v1/students/{$student->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.enrollment_status', 'transferred')
            ->assertJsonPath('data.user.account_status', 'transferred');

        $this->getJson("/api/v1/students/{$student->id}/schedule")
            ->assertStatus(200)
            ->assertJsonPath('student.enrollment_status', 'transferred')
            ->assertJsonPath('student.user.account_status', 'transferred');

        // 4. Verify GET /api/v1/classes and /classes/{id}
        $classesRes = $this->getJson('/api/v1/classes');
        $classesRes->assertStatus(200);
        $classRow = collect($classesRes->json('data'))->firstWhere('id', $schoolClass->id);
        $classStudent = collect($classRow['students'] ?? [])->firstWhere('id', $student->id);
        $this->assertSame('transferred', $classStudent['enrollment_status']);
        $this->assertSame('transferred', $classStudent['user']['account_status']);

        // 5. Verify PUT /api/v1/students/{student}/status supports dropped and suspended
        $this->putJson("/api/v1/students/{$student->id}/status", [
            'account_status' => 'dropped',
        ])->assertStatus(200)
            ->assertJsonPath('student.enrollment_status', 'dropped')
            ->assertJsonPath('student.user.account_status', 'dropped');

        // 6. Verify Teacher Portal /api/v1/teacher-portal/my-students reflects status
        $this->actingAs($teacherUser);
        $teacherStudents = $this->getJson('/api/v1/teacher-portal/my-students');
        $teacherStudents->assertStatus(200);
        $teacherListed = collect($teacherStudents->json('data'))->firstWhere('id', $student->id);
        $this->assertSame('dropped', $teacherListed['enrollment_status']);
        $this->assertSame('dropped', $teacherListed['account_status']);

        // 7. Verify Student Portal /api/v1/student-portal/my-schedule reflects status
        $this->actingAs($studentUser->fresh());
        $this->getJson('/api/v1/student-portal/my-schedule')
            ->assertStatus(200)
            ->assertJsonPath('student.enrollment_status', 'dropped')
            ->assertJsonPath('student.account_status', 'dropped');
    }

    public function test_super_admin_maintenance_mode_and_sub_admin_restrictions(): void
    {
        $teacherUser = User::create([
            'name' => 'Maint Teacher',
            'email' => 'maint.teacher@srnhs.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'teacher',
            'account_status' => 'active',
        ]);
        $studentUser = User::create([
            'name' => 'Maint Student',
            'email' => 'maint.student@srnhs.edu.ph',
            'password' => Hash::make('password123'),
            'role' => 'student',
            'account_status' => 'active',
        ]);
        $schoolClass = SchoolClass::create([
            'name' => 'Grade 10 - Bonifacio',
            'grade_level' => 10,
            'section' => 'Bonifacio',
            'room' => 'Room 204',
        ]);

        // 1. Super Admin enables maintenance mode for Teacher & Student portals with dynamic notice
        $this->actingAs($this->adminUser)
            ->putJson('/api/v1/admin-settings', [
                'teacher_maintenance' => true,
                'student_maintenance' => true,
                'login_notice' => 'Scheduled maintenance until 3:00 PM.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.teacher_maintenance', true)
            ->assertJsonPath('data.student_maintenance', true)
            ->assertJsonPath('data.login_notice', 'Scheduled maintenance until 3:00 PM.');

        // 2. Public portal-status endpoint exposes flags and dynamic notice
        $this->getJson('/api/v1/public/portal-status')
            ->assertStatus(200)
            ->assertJsonPath('data.teacher_maintenance', true)
            ->assertJsonPath('data.student_maintenance', true)
            ->assertJsonPath('data.login_notice', 'Scheduled maintenance until 3:00 PM.');

        // 3. Teacher & Student logins are blocked with 403 maintenance message
        $this->postJson('/api/v1/auth/portal/teacher/login', [
            'email' => $teacherUser->email,
            'password' => 'password123',
        ])->assertStatus(403)
            ->assertJsonPath('status', 'maintenance')
            ->assertJsonPath('message', 'Scheduled maintenance until 3:00 PM.');

        $this->postJson('/api/v1/auth/portal/student/login', [
            'email' => $studentUser->email,
            'password' => 'password123',
        ])->assertStatus(403)
            ->assertJsonPath('status', 'maintenance')
            ->assertJsonPath('message', 'Scheduled maintenance until 3:00 PM.');

        // 4. Super Admin creates a Sub-Admin account
        $subRes = $this->actingAs($this->adminUser)
            ->postJson('/api/v1/sub-admins', [
                'name' => 'Enrollment Clerk',
                'email' => 'clerk@srnhs.edu.ph',
                'password' => 'clerkpass123',
            ]);
        $subRes->assertStatus(201)
            ->assertJsonPath('data.admin_tier', 'sub_admin')
            ->assertJsonPath('data.is_sub_admin', true)
            ->assertJsonPath('data.is_super_admin', false);

        $subAdmin = User::where('email', 'clerk@srnhs.edu.ph')->firstOrFail();

        // 5. Sub-Admin can view lists, create a new student, and enroll unassigned students
        $this->actingAs($subAdmin)
            ->getJson('/api/v1/students')
            ->assertStatus(200);

        $createdStudentRes = $this->actingAs($subAdmin)
            ->postJson('/api/v1/students/provision', [
                'name' => 'New Learner',
                'email' => 'new.learner@srnhs.edu.ph',
            ]);
        $createdStudentRes->assertStatus(201);
        $newStudentId = $createdStudentRes->json('student.id');

        $this->actingAs($subAdmin)
            ->postJson("/api/v1/classes/{$schoolClass->id}/enroll", [
                'student_ids' => [$newStudentId],
            ])
            ->assertStatus(200);

        // 6. Sub-Admin is strictly blocked (403) from Admin Settings, editing/deleting students, and creating teachers
        $this->actingAs($subAdmin)->getJson('/api/v1/admin-settings')->assertStatus(403);
        $this->actingAs($subAdmin)->putJson('/api/v1/admin-settings', [
            'teacher_maintenance' => false,
            'student_maintenance' => false,
            'login_notice' => '',
        ])->assertStatus(403);
        $this->actingAs($subAdmin)->putJson("/api/v1/students/{$newStudentId}", [
            'name' => 'Hacked Name',
        ])->assertStatus(403);
        $this->actingAs($subAdmin)->deleteJson("/api/v1/students/{$newStudentId}")->assertStatus(403);
        $this->actingAs($subAdmin)->postJson('/api/v1/teachers', [
            'name' => 'Unauthorized Teacher',
            'email' => 'unauth.teacher@srnhs.edu.ph',
            'specialization' => 'Math',
        ])->assertStatus(403);
    }
}
