<?php

namespace Tests\Feature;

use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\SchoolYear;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Database\Seeders\DepEdSubjectsMasterlistSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class SubjectsMasterlistTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    public function test_seeder_populates_jhs_matatag_and_shs_curricula_without_activation_status(): void
    {
        $this->assertFalse(Schema::hasColumn('subjects', 'status'));

        $this->seed(DepEdSubjectsMasterlistSeeder::class);
        $firstCount = Subject::count();
        $this->assertGreaterThan(150, $firstCount);

        // JHS strictly uses MATATAG (Key Stage 3); Legacy JHS is excluded
        $this->assertDatabaseHas('subjects', [
            'code' => 'JHS-MATH',
            'education_level' => 'Junior High',
            'key_stage' => 'Key Stage 3',
            'curriculum_version' => 'MATATAG',
        ]);
        $this->assertDatabaseMissing('subjects', ['curriculum_version' => 'Legacy JHS']);

        // SHS uses official DepEd SHS curricula (Key Stage 4)
        $this->assertDatabaseHas('subjects', [
            'code' => 'SSHS-CORE-001',
            'education_level' => 'Senior High',
            'key_stage' => 'Key Stage 4',
            'curriculum_version' => 'Strengthened SHS',
        ]);
        $this->assertDatabaseHas('subjects', [
            'code' => 'LSHS-CORE-01',
            'education_level' => 'Senior High',
            'key_stage' => 'Key Stage 4',
            'curriculum_version' => 'Legacy SHS',
        ]);

        // Re-running seeder must preserve Admin edits without duplicating rows
        $elective = Subject::where('code', 'SSHS-ICT-005')->firstOrFail();
        $elective->update(['name' => 'Computer Systems Servicing (School Approved)']);

        $this->seed(DepEdSubjectsMasterlistSeeder::class);
        $this->assertSame($firstCount, Subject::count());
        $this->assertSame('Computer Systems Servicing (School Approved)', $elective->fresh()->name);
    }

    public function test_admin_can_add_edit_filter_and_delete_subjects_without_activation_workflow(): void
    {
        $this->seed(DepEdSubjectsMasterlistSeeder::class);

        // Rejects elementary grade levels (Grades 1–6)
        $this->actingAs($this->admin)->postJson('/api/v1/subjects', [
            'code' => 'ELEM-MATH-3',
            'name' => 'Elementary Math 3',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Learning Area',
            'grade_levels' => [3],
        ])->assertStatus(422);

        // Rejects MATATAG classification for SHS (Grades 11–12)
        $this->actingAs($this->admin)->postJson('/api/v1/subjects', [
            'code' => 'SHS-BAD',
            'name' => 'Invalid SHS Classification',
            'education_level' => 'Senior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Core',
            'grade_levels' => [11],
        ])->assertStatus(422);

        // Admin adds a valid JHS MATATAG subject
        $createRes = $this->actingAs($this->admin)->postJson('/api/v1/subjects', [
            'code' => 'CUSTOM-TLE-78',
            'name' => 'Applied Digital Literacy',
            'education_level' => 'Junior High',
            'key_stage' => 'Key Stage 3',
            'learning_area' => 'TLE',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Learning Area',
            'grade_levels' => [7, 8],
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.code', 'CUSTOM-TLE-78')
            ->assertJsonPath('data.key_stage', 'Key Stage 3')
            ->assertJsonPath('data.learning_area', 'TLE')
            ->assertJsonPath('data.grade_levels', [7, 8]);

        $subjectId = $createRes->json('data.id');

        // Prevents duplicate subject name in the same curriculum
        $this->actingAs($this->admin)->postJson('/api/v1/subjects', [
            'code' => 'CUSTOM-TLE-DUP',
            'name' => 'Applied Digital Literacy',
            'education_level' => 'Junior High',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Learning Area',
            'grade_levels' => [7],
        ])->assertStatus(422);

        // Filter paginated masterlist by grade 8 & Key Stage 3 (10 per page default)
        $listRes = $this->actingAs($this->admin)->getJson('/api/v1/subjects?paginate=1&grade_level=8&key_stage=Key%20Stage%203&search=CUSTOM-TLE-78');
        $listRes->assertStatus(200)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'CUSTOM-TLE-78');

        // Edit subject name & grades
        $this->actingAs($this->admin)->putJson("/api/v1/subjects/{$subjectId}", [
            'code' => 'CUSTOM-TLE-78',
            'name' => 'Applied Digital Literacy Updated',
            'education_level' => 'Junior High',
            'learning_area' => 'TLE',
            'curriculum_version' => 'MATATAG',
            'subject_type' => 'Specialized',
            'grade_levels' => [7, 8, 9],
        ])->assertStatus(200)
            ->assertJsonPath('data.name', 'Applied Digital Literacy Updated')
            ->assertJsonPath('data.grade_levels', [7, 8, 9]);

        // Activation endpoints no longer exist
        $this->actingAs($this->admin)->patchJson("/api/v1/subjects/{$subjectId}/toggle-status")
            ->assertStatus(404);

        // Delete unreferenced subject succeeds
        $this->actingAs($this->admin)->deleteJson("/api/v1/subjects/{$subjectId}")
            ->assertStatus(200);
        $this->assertDatabaseMissing('subjects', ['id' => $subjectId]);
    }

    public function test_schedule_validation_enforces_grade_curriculum_strand_and_protects_subject_deletion(): void
    {
        $this->seed(DepEdSubjectsMasterlistSeeder::class);
        $activeSy = SchoolYear::active();

        $matatagMath = Subject::where('code', 'JHS-MATH')->firstOrFail(); // MATATAG G7-10
        $shsCore = Subject::where('code', 'SSHS-CORE-001')->firstOrFail(); // Strengthened SHS G11
        $stemLegacy = Subject::where('code', 'LSHS-STEM-01')->firstOrFail(); // Legacy SHS STEM strand

        $grade8Class = SchoolClass::create([
            'name' => 'Grade 8 - Sampaguita',
            'grade_level' => 8,
            'section' => 'Sampaguita',
            'curriculum_version' => 'MATATAG',
            'school_year_id' => $activeSy->id,
            'room' => 'Room 108',
        ]);

        $grade12AbmClass = SchoolClass::create([
            'name' => 'Grade 12 - ABM Rizal',
            'grade_level' => 12,
            'section' => 'Rizal',
            'track' => 'Academic',
            'strand' => 'ABM',
            'curriculum_version' => 'Legacy SHS',
            'school_year_id' => $activeSy->id,
            'room' => 'Room 212',
        ]);

        $qualifiedTeacher = Teacher::create([
            'employee_id' => 'T-2001',
            'name' => 'Mr. Mateo Reyes',
            'email' => 'm.reyes@srnhs.edu.ph',
            'position' => 'Teacher II',
            'specialization' => 'Mathematics',
            'department' => 'JHS',
            'departments' => ['JHS'],
            'assigned_grade_level' => 8,
            'qualified_subject_ids' => [$matatagMath->id],
        ]);
        $qualifiedTeacher->qualifiedSubjects()->sync([$matatagMath->id]);

        $unqualifiedTeacher = Teacher::create([
            'employee_id' => 'T-2002',
            'name' => 'Ms. Carla Cruz',
            'email' => 'c.cruz@srnhs.edu.ph',
            'position' => 'Teacher I',
            'specialization' => 'English',
            'department' => 'JHS',
            'departments' => ['JHS'],
            'assigned_grade_level' => 8,
            'qualified_subject_ids' => [],
        ]);

        // 1. Rejects Grade 11 SHS subject in Grade 8 JHS class
        $this->actingAs($this->admin)->postJson('/api/v1/schedules', [
            'school_class_id' => $grade8Class->id,
            'subject_id' => $shsCore->id,
            'teacher_id' => $qualifiedTeacher->id,
            'day_of_week' => 'Monday',
            'start_time' => '07:30',
            'end_time' => '08:30',
            'room' => 'Room 108',
        ])->assertStatus(422);

        // 2. Rejects incompatible SHS strand subject (STEM Pre-Calculus assigned to ABM section)
        $this->actingAs($this->admin)->postJson('/api/v1/schedules', [
            'school_class_id' => $grade12AbmClass->id,
            'subject_id' => $stemLegacy->id,
            'teacher_id' => null,
            'day_of_week' => 'Monday',
            'start_time' => '07:30',
            'end_time' => '08:30',
            'room' => 'Room 212',
        ])->assertStatus(422);

        // 3. Rejects unqualified teacher for JHS-MATH
        $this->actingAs($this->admin)->postJson('/api/v1/schedules', [
            'school_class_id' => $grade8Class->id,
            'subject_id' => $matatagMath->id,
            'teacher_id' => $unqualifiedTeacher->id,
            'day_of_week' => 'Monday',
            'start_time' => '07:30',
            'end_time' => '08:30',
            'room' => 'Room 108',
        ])->assertStatus(422);

        // 4. Succeeds with qualified available teacher
        $this->actingAs($this->admin)->postJson('/api/v1/schedules', [
            'school_class_id' => $grade8Class->id,
            'subject_id' => $matatagMath->id,
            'teacher_id' => $qualifiedTeacher->id,
            'day_of_week' => 'Monday',
            'start_time' => '07:30',
            'end_time' => '08:30',
            'room' => 'Room 108',
        ])->assertStatus(201);

        // 5. Succeeds with TBA (teacher_id = null) for another time slot
        $this->actingAs($this->admin)->postJson('/api/v1/schedules', [
            'school_class_id' => $grade8Class->id,
            'subject_id' => $matatagMath->id,
            'teacher_id' => null,
            'day_of_week' => 'Tuesday',
            'start_time' => '07:30',
            'end_time' => '08:30',
            'room' => 'Room 108',
        ])->assertStatus(201);

        // 6. Prevents unsafe deletion of a subject referenced by schedules / qualified teachers
        $this->actingAs($this->admin)
            ->deleteJson("/api/v1/subjects/{$matatagMath->id}")
            ->assertStatus(422);
    }
}
