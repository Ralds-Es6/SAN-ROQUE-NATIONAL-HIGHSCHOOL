<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::disableForeignKeyConstraints();

        Schema::dropIfExists('assessment_grades');
        Schema::dropIfExists('student_feedback');
        Schema::dropIfExists('student_feedbacks');
        Schema::dropIfExists('assessments');
        Schema::dropIfExists('student_quarterly_grades');
        Schema::dropIfExists('school_subject_offerings');

        Schema::enableForeignKeyConstraints();
    }

    public function down(): void
    {
        // Grade assessment and redundant subject offering tables intentionally removed.
    }
};

