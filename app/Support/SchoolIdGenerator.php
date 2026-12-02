<?php

namespace App\Support;

use App\Models\Student;
use App\Models\Teacher;
use Carbon\CarbonInterface;

class SchoolIdGenerator
{
    /**
     * Generate a clean, immutable, collision-safe school ID:
     *   Teacher: TCH-MA-261202-01
     *   Student: STU-JU-261202-01
     *
     * Format: {PREFIX}-{FIRST_2_LETTERS}-{YYMMDD}-{2_DIGIT_SEQUENCE}
     */
    public static function generate(string $role, ?string $name, ?CarbonInterface $timestamp = null): string
    {
        $isTeacher = strtolower($role) === 'teacher';
        $prefix = $isTeacher ? 'TCH' : 'STU';
        $initials = self::extractInitials($name);
        $dateStamp = ($timestamp ?: now())->format('ymd');
        $base = "{$prefix}-{$initials}-{$dateStamp}-";

        $existingIds = $isTeacher
            ? Teacher::where('uuid', 'like', $base . '%')
                ->orWhere('employee_id', 'like', $base . '%')
                ->get(['uuid', 'employee_id'])
                ->flatMap(fn ($row) => [$row->uuid, $row->employee_id])
                ->filter()
                ->all()
            : Student::where('uuid', 'like', $base . '%')
                ->orWhere('lrn', 'like', $base . '%')
                ->get(['uuid', 'lrn'])
                ->flatMap(fn ($row) => [$row->uuid, $row->lrn])
                ->filter()
                ->all();

        $maxSeq = 0;
        foreach ($existingIds as $id) {
            if (str_starts_with($id, $base)) {
                $suffix = substr($id, strlen($base));
                if (ctype_digit($suffix)) {
                    $maxSeq = max($maxSeq, (int) $suffix);
                }
            }
        }

        $nextSeq = $maxSeq + 1;
        $candidate = $base . str_pad((string) $nextSeq, 2, '0', STR_PAD_LEFT);

        // Final uniqueness safeguard
        while (self::exists($isTeacher, $candidate)) {
            $nextSeq++;
            $candidate = $base . str_pad((string) $nextSeq, 2, '0', STR_PAD_LEFT);
        }

        return $candidate;
    }

    /**
     * Extract the first 2 alphabetical characters of the user's name (ignoring common honorifics).
     */
    public static function extractInitials(?string $name): string
    {
        $cleaned = trim((string) $name);
        // Strip leading academic/courtesy honorifics so "Dr. Maria Santos" -> "MA"
        $cleaned = preg_replace('/^(dr|mr|mrs|ms|prof|engr|sir|maam)\.?\s+/i', '', $cleaned) ?? $cleaned;
        $lettersOnly = preg_replace('/[^A-Za-z]/', '', $cleaned) ?? '';

        if (strlen($lettersOnly) >= 2) {
            return strtoupper(substr($lettersOnly, 0, 2));
        }

        if (strlen($lettersOnly) === 1) {
            return strtoupper($lettersOnly) . 'X';
        }

        return 'US';
    }

    private static function exists(bool $isTeacher, string $candidate): bool
    {
        if ($isTeacher) {
            return Teacher::where('uuid', $candidate)->orWhere('employee_id', $candidate)->exists();
        }

        return Student::where('uuid', $candidate)->orWhere('lrn', $candidate)->exists();
    }
}

