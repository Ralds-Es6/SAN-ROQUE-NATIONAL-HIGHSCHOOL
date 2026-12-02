<?php

namespace App\Models;

use App\Support\SchoolIdGenerator;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Student extends Model
{
    use HasFactory;

    protected $fillable = [
        'uuid',
        'user_id',
        'school_class_id',
        'track',
        'strand',
        'lrn',
        'name',
        'email',
        'verification_status', // verified, pending, rejected
        'document_type',
        'document_reference',
        'verified_by',
        'verified_at',
        'rejection_reason',
    ];

    protected $appends = [
        'enrollment_status',
    ];

    protected static function booted(): void
    {
        static::creating(function (Student $student) {
            if (empty($student->uuid)) {
                $student->uuid = SchoolIdGenerator::generate('student', $student->name, $student->created_at);
            }
            if (empty($student->lrn)) {
                $student->lrn = $student->uuid;
            }
        });
    }

    protected function casts(): array
    {
        return [
            'verified_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function getEnrollmentStatusAttribute(): string
    {
        if ($this->relationLoaded('user')) {
            return $this->user?->account_status ?: 'active';
        }

        if ($this->user_id) {
            return $this->user()->value('account_status') ?: 'active';
        }

        return 'active';
    }
}
