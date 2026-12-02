<?php

namespace Database\Seeders;

use App\Models\SchoolClass;
use App\Models\SchoolYear;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AyalaDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. DepEd Grades 7–12 Subjects Masterlist (MATATAG JHS, Legacy JHS, Strengthened SHS & Legacy SHS)
        $this->call(DepEdSubjectsMasterlistSeeder::class);

        // 2. Seeded Portal Accounts (credentials loaded strictly from .env via config/seeders.php)
        $adminUser = $this->seedAdminAccount();
        $teacher = $this->seedTeacherAccount();
        $this->seedStudentAccount($adminUser, $teacher);
    }

    protected function seedAdminAccount(): ?User
    {
        $cfg = config('seeders.admin');
        if (empty($cfg['email']) || empty($cfg['password'])) {
            $this->command?->warn('Skipping admin seeder: SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set in .env.');
            return User::where('role', 'admin')->first();
        }

        return User::updateOrCreate(
            ['email' => $cfg['email']],
            [
                'name' => $cfg['name'] ?: 'Administrator',
                'password' => Hash::make($cfg['password']),
                'role' => 'admin',
                'account_status' => 'active',
                'must_change_password' => false,
            ]
        );
    }

    protected function seedTeacherAccount(): ?Teacher
    {
        $cfg = config('seeders.teacher');
        if (empty($cfg['email']) || empty($cfg['password'])) {
            $this->command?->warn('Skipping teacher seeder: SEED_TEACHER_EMAIL / SEED_TEACHER_PASSWORD not set in .env.');
            return null;
        }

        $gradeLevel = (int) ($cfg['grade_level'] ?: 10);
        $department = strtoupper((string) ($cfg['department'] ?: ($gradeLevel >= 11 ? 'SHS' : 'JHS')));
        $qualifiedSubjectIds = Subject::where('curriculum_version', $department === 'SHS' ? 'Strengthened SHS' : 'MATATAG')
            ->where(function ($q) use ($gradeLevel) {
                $q->whereHas('gradeLevelModels', fn ($gq) => $gq->where('level', $gradeLevel))
                  ->orWhere('grade_level', $gradeLevel);
            })
            ->pluck('id')
            ->all();

        $user = User::updateOrCreate(
            ['email' => $cfg['email']],
            [
                'name' => $cfg['name'] ?: 'Faculty Member',
                'password' => Hash::make($cfg['password']),
                'role' => 'teacher',
                'account_status' => 'active',
                'must_change_password' => false,
            ]
        );

        $existingTeacher = Teacher::where('email', $cfg['email'])->first();
        $teacherUuid = $existingTeacher?->uuid ?: (string) Str::uuid();

        $teacher = Teacher::updateOrCreate(
            ['email' => $cfg['email']],
            [
                'uuid' => $teacherUuid,
                'user_id' => $user->id,
                'employee_id' => $cfg['employee_id'] ?: $teacherUuid,
                'name' => $cfg['name'] ?: 'Faculty Member',
                'position' => $cfg['position'] ?: 'Teacher I',
                'specialization' => $cfg['specialization'] ?: 'General Education',
                'department' => $department,
                'departments' => [$department],
                'assigned_grade_level' => $gradeLevel,
                'qualified_subject_ids' => $qualifiedSubjectIds,
                'permissions' => [
                    'is_adviser_eligible' => true,
                    'is_department_head' => false,
                ],
                'max_weekly_hours' => 30,
                'max_classes_per_day' => 9,
            ]
        );

        $teacher->qualifiedSubjects()->sync($qualifiedSubjectIds);

        return $teacher;
    }

    protected function seedStudentAccount(?User $adminUser, ?Teacher $teacher): ?Student
    {
        $cfg = config('seeders.student');
        if (empty($cfg['email']) || empty($cfg['password'])) {
            $this->command?->warn('Skipping student seeder: SEED_STUDENT_EMAIL / SEED_STUDENT_PASSWORD not set in .env.');
            return null;
        }

        $schoolYear = SchoolYear::active();
        $classGradeLevel = (int) ($cfg['class_grade_level'] ?: 10);

        $schoolClass = SchoolClass::first() ?? SchoolClass::firstOrCreate(
            ['name' => $cfg['class_name'] ?: 'Grade 10 - Rizal'],
            [
                'grade_level' => $classGradeLevel,
                'section' => $cfg['class_section'] ?: 'Rizal',
                'room' => $cfg['class_room'] ?: 'Room 202',
                'adviser_id' => $teacher?->id,
                'curriculum_version' => $schoolYear?->curriculumForGrade($classGradeLevel) ?? 'MATATAG',
                'school_year_id' => $schoolYear?->id,
                'max_capacity' => 45,
                'shift' => 'Whole Day Shift',
                'operating_days' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            ]
        );

        $user = User::updateOrCreate(
            ['email' => $cfg['email']],
            [
                'name' => $cfg['name'] ?: 'Student Learner',
                'password' => Hash::make($cfg['password']),
                'role' => 'student',
                'account_status' => 'active',
                'must_change_password' => false,
            ]
        );

        $existingStudent = Student::where('email', $cfg['email'])->first();
        $studentUuid = $existingStudent?->uuid ?: (string) Str::uuid();

        return Student::updateOrCreate(
            ['email' => $cfg['email']],
            [
                'uuid' => $studentUuid,
                'lrn' => $cfg['lrn'] ?: $studentUuid,
                'user_id' => $user->id,
                'school_class_id' => $schoolClass->id,
                'track' => $schoolClass->track,
                'strand' => $schoolClass->strand,
                'name' => $cfg['name'] ?: 'Student Learner',
                'verification_status' => 'verified',
                'document_type' => 'Certificate of Registration (COR)',
                'verified_by' => $adminUser?->id,
                'verified_at' => now(),
            ]
        );
    }
}
