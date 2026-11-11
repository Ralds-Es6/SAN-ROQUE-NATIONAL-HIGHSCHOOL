<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Add key_stage and learning_area columns cleanly without recreating subjects table
        Schema::table('subjects', function (Blueprint $table) {
            if (!Schema::hasColumn('subjects', 'key_stage')) {
                $table->string('key_stage', 30)->default('Key Stage 3')->after('education_level');
            }
            if (!Schema::hasColumn('subjects', 'learning_area')) {
                $table->string('learning_area', 120)->nullable()->after('key_stage');
            }
        });

        // 2. Backfill key_stage and learning_area on all existing subjects
        $matatagLearningAreas = [
            'JHS-FIL' => 'Filipino',
            'JHS-ENG' => 'English',
            'JHS-MATH' => 'Mathematics',
            'JHS-SCI' => 'Science',
            'JHS-AP' => 'Araling Panlipunan',
            'JHS-VE' => 'Values Education',
            'JHS-MAPEH' => 'MAPEH',
            'JHS-TLE' => 'TLE',
        ];

        $existing = DB::table('subjects')->get();
        foreach ($existing as $subj) {
            $isShs = ($subj->education_level === 'Senior High') || ((int) ($subj->grade_level ?? 7) >= 11);
            $keyStage = $isShs ? 'Key Stage 4' : 'Key Stage 3';
            $learningArea = $subj->learning_area;

            if (empty($learningArea)) {
                if (!$isShs) {
                    $learningArea = $matatagLearningAreas[$subj->code] ?? $subj->name;
                } else {
                    $learningArea = $subj->cluster ?: ($subj->strand ?: ($subj->subject_type ?: 'Core'));
                }
            }

            DB::table('subjects')
                ->where('id', $subj->id)
                ->update([
                    'education_level' => $isShs ? 'Senior High' : 'Junior High',
                    'key_stage' => $keyStage,
                    'learning_area' => $learningArea,
                ]);
        }

        // 3. Remove unreferenced Legacy JHS subjects so JHS strictly follows MATATAG
        $legacyJhsIds = DB::table('subjects')
            ->where('curriculum_version', 'Legacy JHS')
            ->pluck('id');

        foreach ($legacyJhsIds as $sid) {
            $inUse = DB::table('schedules')->where('subject_id', $sid)->exists()
                || DB::table('teaching_loads')->where('subject_id', $sid)->exists()
                || DB::table('assessments')->where('subject_id', $sid)->exists()
                || DB::table('teacher_subjects')->where('subject_id', $sid)->exists()
                || (Schema::hasTable('student_quarterly_grades') && DB::table('student_quarterly_grades')->where('subject_id', $sid)->exists());

            if (!$inUse) {
                DB::table('subject_grade_levels')->where('subject_id', $sid)->delete();
                DB::table('subject_prerequisites')->where('subject_id', $sid)->orWhere('prerequisite_subject_id', $sid)->delete();
                if (Schema::hasTable('school_subject_offerings')) {
                    DB::table('school_subject_offerings')->where('subject_id', $sid)->delete();
                }
                DB::table('subjects')->where('id', $sid)->delete();
            }
        }

        // 4. Safely drop activation-status column (subjects simply exist in the masterlist or are deleted)
        if (Schema::hasColumn('subjects', 'status')) {
            Schema::disableForeignKeyConstraints();
            Schema::table('subjects', function (Blueprint $table) {
                $table->dropColumn('status');
            });
            Schema::enableForeignKeyConstraints();
        }
    }

    public function down(): void
    {
        Schema::table('subjects', function (Blueprint $table) {
            if (!Schema::hasColumn('subjects', 'status')) {
                $table->string('status', 20)->default('active')->after('color');
            }
        });

        $dropCols = array_values(array_filter([
            'key_stage',
            'learning_area',
        ], fn ($col) => Schema::hasColumn('subjects', $col)));

        if (!empty($dropCols)) {
            Schema::disableForeignKeyConstraints();
            Schema::table('subjects', function (Blueprint $table) use ($dropCols) {
                $table->dropColumn($dropCols);
            });
            Schema::enableForeignKeyConstraints();
        }
    }
};

