<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. School Years & Curriculum Governance
        if (!Schema::hasTable('school_years')) {
            Schema::create('school_years', function (Blueprint $table) {
                $table->id();
                $table->string('name', 30)->unique(); // e.g., "2026-2027"
                $table->boolean('is_active')->default(false);
                $table->boolean('shs_grade12_is_pilot')->default(false);
                $table->json('jhs_matatag_grades')->nullable(); // e.g., [7, 8, 9, 10]
                $table->timestamps();
            });
        }

        // Seed initial active school year & grade levels cleanly
        $now = now();
        if (DB::table('school_years')->where('name', '2026-2027')->doesntExist()) {
            DB::table('school_years')->insert([
                'name' => '2026-2027',
                'is_active' => true,
                'shs_grade12_is_pilot' => false,
                'jhs_matatag_grades' => json_encode([7, 8, 9, 10]),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // 2. Grade Levels (Grades 7–12)
        if (!Schema::hasTable('grade_levels')) {
            Schema::create('grade_levels', function (Blueprint $table) {
                $table->id();
                $table->unsignedTinyInteger('level')->unique();
                $table->string('name', 40);
                $table->string('education_level', 30); // Junior High | Senior High
                $table->timestamps();
            });

            $levels = [];
            for ($g = 7; $g <= 12; $g++) {
                $levels[] = [
                    'level' => $g,
                    'name' => "Grade {$g}",
                    'education_level' => $g >= 11 ? 'Senior High' : 'Junior High',
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            DB::table('grade_levels')->insert($levels);
        }

        // 3. Extend subjects table while preserving existing columns for backward compatibility
        Schema::table('subjects', function (Blueprint $table) {
            if (!Schema::hasColumn('subjects', 'description')) {
                $table->text('description')->nullable()->after('name');
            }
            if (!Schema::hasColumn('subjects', 'education_level')) {
                $table->string('education_level', 30)->default('Junior High')->after('description');
            }
            if (!Schema::hasColumn('subjects', 'curriculum_version')) {
                $table->string('curriculum_version', 50)->default('MATATAG')->after('education_level');
            }
            if (!Schema::hasColumn('subjects', 'subject_type')) {
                $table->string('subject_type', 40)->default('Learning Area')->after('curriculum_version');
            }
            if (!Schema::hasColumn('subjects', 'track')) {
                $table->string('track', 60)->nullable()->after('subject_type');
            }
            if (!Schema::hasColumn('subjects', 'cluster')) {
                $table->string('cluster', 120)->nullable()->after('track');
            }
            if (!Schema::hasColumn('subjects', 'nc_equivalent')) {
                $table->string('nc_equivalent', 80)->nullable()->after('cluster');
            }
            if (!Schema::hasColumn('subjects', 'status')) {
                $table->string('status', 20)->default('active')->after('color');
            }
            if (!Schema::hasColumn('subjects', 'needs_review')) {
                $table->boolean('needs_review')->default(false)->after('status');
            }
            if (!Schema::hasColumn('subjects', 'is_national_reference')) {
                $table->boolean('is_national_reference')->default(true)->after('needs_review');
            }
        });

        // 4. Subject Grade Levels (many-to-many / multi-grade applicability)
        if (!Schema::hasTable('subject_grade_levels')) {
            Schema::create('subject_grade_levels', function (Blueprint $table) {
                $table->id();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->foreignId('grade_level_id')->constrained('grade_levels')->cascadeOnDelete();
                $table->foreignId('school_year_id')->nullable()->constrained('school_years')->nullOnDelete();
                $table->string('semester', 30)->nullable();
                $table->timestamps();

                $table->unique(['subject_id', 'grade_level_id', 'school_year_id', 'semester'], 'unique_subject_grade_scope');
            });
        }

        // 5. Subject Prerequisites
        if (!Schema::hasTable('subject_prerequisites')) {
            Schema::create('subject_prerequisites', function (Blueprint $table) {
                $table->id();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->foreignId('prerequisite_subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->timestamps();

                $table->unique(['subject_id', 'prerequisite_subject_id'], 'unique_subject_prerequisite');
            });
        }

        // 6. Teacher Qualified Subjects (normalized pivot replacing JSON-only storage)
        if (!Schema::hasTable('teacher_subjects')) {
            Schema::create('teacher_subjects', function (Blueprint $table) {
                $table->id();
                $table->foreignId('teacher_id')->constrained('teachers')->cascadeOnDelete();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->timestamps();

                $table->unique(['teacher_id', 'subject_id'], 'unique_teacher_subject');
            });
        }

        // 7. School Subject Offerings (separates National Catalogue from School Offerings)
        if (!Schema::hasTable('school_subject_offerings')) {
            Schema::create('school_subject_offerings', function (Blueprint $table) {
                $table->id();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->foreignId('school_year_id')->constrained('school_years')->cascadeOnDelete();
                $table->boolean('is_offered')->default(false);
                $table->timestamp('approved_at')->nullable();
                $table->timestamps();

                $table->unique(['subject_id', 'school_year_id'], 'unique_school_subject_offering');
            });
        }

        // 8. Extend school_classes with curriculum_version & school_year_id
        Schema::table('school_classes', function (Blueprint $table) {
            if (!Schema::hasColumn('school_classes', 'curriculum_version')) {
                $table->string('curriculum_version', 50)->nullable()->after('strand');
            }
            if (!Schema::hasColumn('school_classes', 'school_year_id')) {
                $table->foreignId('school_year_id')->nullable()->after('curriculum_version')->constrained('school_years')->nullOnDelete();
            }
        });

        // 9. Allow TBA (teacher_id = null) on teaching_loads and schedules
        Schema::table('teaching_loads', function (Blueprint $table) {
            $table->foreignId('teacher_id')->nullable()->change();
        });
        Schema::table('schedules', function (Blueprint $table) {
            $table->foreignId('teacher_id')->nullable()->change();
        });

        // Backfill any existing subjects into subject_grade_levels and teachers.qualified_subject_ids into teacher_subjects
        $gradeLevelMap = DB::table('grade_levels')->pluck('id', 'level');
        $existingSubjects = DB::table('subjects')->get();
        foreach ($existingSubjects as $subj) {
            $gl = (int) ($subj->grade_level ?: 7);
            $glId = $gradeLevelMap[$gl] ?? null;
            if ($glId && DB::table('subject_grade_levels')->where('subject_id', $subj->id)->where('grade_level_id', $glId)->doesntExist()) {
                DB::table('subject_grade_levels')->insert([
                    'subject_id' => $subj->id,
                    'grade_level_id' => $glId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        $existingTeachers = DB::table('teachers')->get(['id', 'qualified_subject_ids']);
        foreach ($existingTeachers as $t) {
            $qIds = json_decode((string) $t->qualified_subject_ids, true);
            if (is_array($qIds)) {
                foreach ($qIds as $sid) {
                    $sid = (int) $sid;
                    if ($sid > 0 && DB::table('subjects')->where('id', $sid)->exists()) {
                        DB::table('teacher_subjects')->insertOrIgnore([
                            'teacher_id' => $t->id,
                            'subject_id' => $sid,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }
            }
        }
    }

    public function down(): void
    {
        Schema::table('schedules', function (Blueprint $table) {
            $table->foreignId('teacher_id')->nullable(false)->change();
        });
        Schema::table('teaching_loads', function (Blueprint $table) {
            $table->foreignId('teacher_id')->nullable(false)->change();
        });

        Schema::table('school_classes', function (Blueprint $table) {
            if (Schema::hasColumn('school_classes', 'school_year_id')) {
                $table->dropConstrainedForeignId('school_year_id');
            }
            if (Schema::hasColumn('school_classes', 'curriculum_version')) {
                $table->dropColumn('curriculum_version');
            }
        });

        Schema::dropIfExists('school_subject_offerings');
        Schema::dropIfExists('teacher_subjects');
        Schema::dropIfExists('subject_prerequisites');
        Schema::dropIfExists('subject_grade_levels');

        Schema::table('subjects', function (Blueprint $table) {
            $cols = array_filter([
                'description',
                'education_level',
                'curriculum_version',
                'subject_type',
                'track',
                'cluster',
                'nc_equivalent',
                'status',
                'needs_review',
                'is_national_reference',
            ], fn ($c) => Schema::hasColumn('subjects', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::dropIfExists('grade_levels');
        Schema::dropIfExists('school_years');
    }
};

