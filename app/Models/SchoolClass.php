<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SchoolClass extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'grade_level',
        'track',
        'strand',
        'curriculum_version',
        'school_year_id',
        'section',
        'adviser_id',
        'room',
        'max_capacity',
        'shift',
        'operating_days',
    ];

    protected $casts = [
        'grade_level' => 'integer',
        'school_year_id' => 'integer',
        'max_capacity' => 'integer',
        'operating_days' => 'array',
    ];

    public function schoolYear(): BelongsTo
    {
        return $this->belongsTo(SchoolYear::class);
    }

    public function resolveEffectiveCurriculumVersion(): string
    {
        if (!empty($this->curriculum_version)) {
            return $this->curriculum_version;
        }

        $sy = $this->relationLoaded('schoolYear') ? $this->schoolYear : ($this->school_year_id ? SchoolYear::find($this->school_year_id) : null);
        $sy = $sy ?? SchoolYear::active();

        if ($sy) {
            return $sy->curriculumForGrade((int) $this->grade_level);
        }

        return ((int) $this->grade_level >= 11) ? 'Strengthened SHS' : 'MATATAG';
    }

    public function adviser(): BelongsTo
    {
        return $this->belongsTo(Teacher::class, 'adviser_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    public function teachingLoads(): HasMany
    {
        return $this->hasMany(TeachingLoad::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }

    public function breaks(): HasMany
    {
        return $this->hasMany(SectionBreak::class);
    }
}
