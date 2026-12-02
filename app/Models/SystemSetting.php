<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class SystemSetting extends Model
{
    protected $fillable = [
        'key',
        'value',
    ];

    public static function getValue(string $key, ?string $default = null): ?string
    {
        if (!Schema::hasTable('system_settings')) {
            return $default;
        }

        $record = static::where('key', $key)->first();
        return $record ? $record->value : $default;
    }

    public static function getBool(string $key, bool $default = false): bool
    {
        $val = static::getValue($key);
        if ($val === null) {
            return $default;
        }

        return in_array(strtolower(trim($val)), ['1', 'true', 'yes', 'on'], true);
    }

    public static function setValue(string $key, mixed $value): void
    {
        $stored = is_bool($value) ? ($value ? '1' : '0') : ($value === null ? '' : (string) $value);

        static::updateOrCreate(
            ['key' => $key],
            ['value' => $stored]
        );
    }

    public static function getPortalStatus(): array
    {
        return [
            'teacher_maintenance' => static::getBool('teacher_maintenance', false),
            'student_maintenance' => static::getBool('student_maintenance', false),
            'login_notice' => (string) (static::getValue('login_notice', '') ?? ''),
        ];
    }
}

