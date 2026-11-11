<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SchoolYear extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'is_active',
        'shs_grade12_is_pilot',
        'jhs_matatag_grades',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'shs_grade12_is_pilot' => 'boolean',
        'jhs_matatag_grades' => 'array',
    ];

    public function schoolClasses(): HasMany
    {
        return $this->hasMany(SchoolClass::class);
    }

    public static function active(): ?self
    {
        return static::where('is_active', true)->first()
            ?? static::orderByDesc('id')->first();
    }

    public function curriculumForGrade(int $gradeLevel): string
    {
        if ($gradeLevel <= 10) {
            $matatagGrades = is_array($this->jhs_matatag_grades) ? array_map('intval', $this->jhs_matatag_grades) : [7, 8, 9, 10];
            return in_array($gradeLevel, $matatagGrades, true) ? 'MATATAG' : 'Legacy JHS';
        }

        if ($gradeLevel === 11) {
            return 'Strengthened SHS';
        }

        return $this->shs_grade12_is_pilot ? 'Strengthened SHS' : 'Legacy SHS';
    }
}

