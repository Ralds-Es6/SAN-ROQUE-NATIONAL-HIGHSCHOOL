<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'description',
        'education_level',
        'key_stage',
        'learning_area',
        'curriculum_version',
        'subject_type',
        'track',
        'cluster',
        'nc_equivalent',
        'grade_level',
        'strand',
        'weekly_hours',
        'color',
        'needs_review',
        'is_national_reference',
    ];

    protected $casts = [
        'grade_level' => 'integer',
        'weekly_hours' => 'integer',
        'needs_review' => 'boolean',
        'is_national_reference' => 'boolean',
    ];

    protected $hidden = [
        'gradeLevelModels',
    ];

    protected $appends = [
        'grade_levels',
        'prerequisite_ids',
        'semesters',
    ];

    public function gradeLevelModels(): BelongsToMany
    {
        return $this->belongsToMany(GradeLevel::class, 'subject_grade_levels')
            ->withPivot(['school_year_id', 'semester'])
            ->withTimestamps();
    }

    public function subjectGradeLevelEntries(): HasMany
    {
        return $this->hasMany(SubjectGradeLevel::class);
    }

    public function prerequisites(): BelongsToMany
    {
        return $this->belongsToMany(
            Subject::class,
            'subject_prerequisites',
            'subject_id',
            'prerequisite_subject_id'
        )->withTimestamps();
    }

    public function dependentSubjects(): BelongsToMany
    {
        return $this->belongsToMany(
            Subject::class,
            'subject_prerequisites',
            'prerequisite_subject_id',
            'subject_id'
        )->withTimestamps();
    }

    public function qualifiedTeachers(): BelongsToMany
    {
        return $this->belongsToMany(Teacher::class, 'teacher_subjects')
            ->withTimestamps();
    }

    public function teachingLoads(): HasMany
    {
        return $this->hasMany(TeachingLoad::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }

    public function getGradeLevelsAttribute(): array
    {
        $levels = $this->relationLoaded('gradeLevelModels')
            ? $this->getRelation('gradeLevelModels')->pluck('level')->map(fn ($l) => (int) $l)->unique()->sort()->values()->all()
            : $this->gradeLevelModels()->pluck('level')->map(fn ($l) => (int) $l)->unique()->sort()->values()->all();

        if (empty($levels) && !empty($this->grade_level)) {
            return [(int) $this->grade_level];
        }

        return $levels;
    }

    public function getSemestersAttribute(): array
    {
        $entries = $this->relationLoaded('gradeLevelModels')
            ? $this->getRelation('gradeLevelModels')
            : $this->gradeLevelModels()->get();

        return $entries
            ->map(fn ($gl) => [
                'grade_level' => (int) $gl->level,
                'semester' => $gl->pivot?->semester ?? null,
            ])
            ->values()
            ->all();
    }

    public function getPrerequisiteIdsAttribute(): array
    {
        if ($this->relationLoaded('prerequisites')) {
            return $this->getRelation('prerequisites')->pluck('id')->map(fn ($id) => (int) $id)->values()->all();
        }

        return $this->prerequisites()->pluck('subjects.id')->map(fn ($id) => (int) $id)->values()->all();
    }

    public function getIsOfferedAttribute(): bool
    {
        return $this->isOfferedInSchoolYear();
    }

    public function appliesToGrade(int $gradeLevel): bool
    {
        $levels = $this->grade_levels;
        if (!empty($levels)) {
            return in_array($gradeLevel, $levels, true);
        }

        return (int) $this->grade_level === $gradeLevel;
    }

    public function isOfferedInSchoolYear(?int $schoolYearId = null): bool
    {
        // All subjects in the masterlist are directly selectable; removal is handled via delete.
        return true;
    }
}
