<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users') && !Schema::hasColumn('users', 'admin_tier')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('admin_tier')->nullable()->after('role'); // super_admin, sub_admin
            });

            // Existing admins default to super_admin
            DB::table('users')
                ->where('role', 'admin')
                ->whereNull('admin_tier')
                ->update(['admin_tier' => 'super_admin']);
        }

        if (!Schema::hasTable('system_settings')) {
            Schema::create('system_settings', function (Blueprint $table) {
                $table->id();
                $table->string('key')->unique();
                $table->text('value')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');

        if (Schema::hasTable('users') && Schema::hasColumn('users', 'admin_tier')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('admin_tier');
            });
        }
    }
};

