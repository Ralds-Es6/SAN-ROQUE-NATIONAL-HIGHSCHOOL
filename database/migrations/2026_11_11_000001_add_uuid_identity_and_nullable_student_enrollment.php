<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('teachers') && !Schema::hasColumn('teachers', 'uuid')) {
            Schema::table('teachers', function (Blueprint $table) {
                $table->uuid('uuid')->nullable()->unique()->after('id');
            });

            DB::table('teachers')->whereNull('uuid')->orderBy('id')->each(function ($row) {
                DB::table('teachers')->where('id', $row->id)->update([
                    'uuid' => (string) Str::uuid(),
                ]);
            });
        }

        if (Schema::hasTable('students')) {
            Schema::table('students', function (Blueprint $table) {
                if (!Schema::hasColumn('students', 'uuid')) {
                    $table->uuid('uuid')->nullable()->unique()->after('id');
                }
            });

            // Make school_class_id nullable with nullOnDelete so students can exist without active enrollment
            // and deleting a classroom unassigns students rather than deleting student accounts.
            Schema::table('students', function (Blueprint $table) {
                $table->dropForeign(['school_class_id']);
            });

            Schema::table('students', function (Blueprint $table) {
                $table->foreignId('school_class_id')
                    ->nullable()
                    ->change();
                $table->foreign('school_class_id')
                    ->references('id')
                    ->on('school_classes')
                    ->nullOnDelete();
            });

            DB::table('students')->whereNull('uuid')->orderBy('id')->each(function ($row) {
                DB::table('students')->where('id', $row->id)->update([
                    'uuid' => (string) Str::uuid(),
                ]);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('teachers') && Schema::hasColumn('teachers', 'uuid')) {
            Schema::table('teachers', function (Blueprint $table) {
                $table->dropUnique(['uuid']);
                $table->dropColumn('uuid');
            });
        }

        if (Schema::hasTable('students') && Schema::hasColumn('students', 'uuid')) {
            Schema::table('students', function (Blueprint $table) {
                $table->dropUnique(['uuid']);
                $table->dropColumn('uuid');
            });
        }
    }
};

