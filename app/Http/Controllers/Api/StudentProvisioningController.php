<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\SchoolIdGenerator;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\TeachingLoad;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StudentProvisioningController extends Controller
{
    /**
     * Supported official school documentation types physically presented during registration.
     */
    public const SUPPORTED_DOCUMENT_TYPES = [
        'Certificate of Registration (COR)',
        'School-issued identification',
        'Enrollment-related document',
        'Other valid school-approved supporting documentation',
        'System Provisioned',
    ];

    /**
     * List provisioned students with search, section/subject/schedule filters, and strict RBAC scoping.
     */
    public function index(Request $request): JsonResponse
    {
        $user = Auth::user() ?? $request->user();
        $isTeacher = $user && $user->role === 'teacher';

        $query = $isTeacher
            ? Student::with(['schoolClass', 'user'])
            : Student::with(['schoolClass', 'user', 'verifiedBy']);

        // Strict RBAC: If authenticated user is a teacher, restrict view exclusively to students in their assigned classes
        if ($isTeacher) {
            $teacher = Teacher::where('user_id', $user->id)->first()
                ?? Teacher::where('email', $user->email)->first();

            if (!$teacher) {
                return response()->json([
                    'success' => true,
                    'data' => [],
                    'meta' => [
                        'current_page' => 1,
                        'last_page' => 1,
                        'per_page' => 20,
                        'total' => 0,
                    ],
                ]);
            }

            $teachingClassIds = Schedule::where('teacher_id', $teacher->id)->pluck('school_class_id')->toArray();
            $loadClassIds = TeachingLoad::where('teacher_id', $teacher->id)->pluck('school_class_id')->toArray();
            $advisingClassIds = SchoolClass::where('adviser_id', $teacher->id)->pluck('id')->toArray();
            $allowedClassIds = array_values(array_unique(array_filter(array_merge($teachingClassIds, $loadClassIds, $advisingClassIds))));

            // Optional Filter by Subject (only classes where this teacher teaches that subject)
            if ($subjectId = $request->input('subject_id')) {
                $subjectScheduleClasses = Schedule::where('teacher_id', $teacher->id)
                    ->where('subject_id', $subjectId)
                    ->pluck('school_class_id')
                    ->toArray();
                $subjectLoadClasses = TeachingLoad::where('teacher_id', $teacher->id)
                    ->where('subject_id', $subjectId)
                    ->pluck('school_class_id')
                    ->toArray();
                $subjectClassIds = array_values(array_unique(array_merge($subjectScheduleClasses, $subjectLoadClasses)));
                $allowedClassIds = array_values(array_intersect($allowedClassIds, $subjectClassIds));
            }

            // Optional Filter by Schedule ID (only if the schedule belongs to this teacher)
            if ($scheduleId = $request->input('schedule_id')) {
                $schedClassIds = Schedule::where('teacher_id', $teacher->id)
                    ->where('id', $scheduleId)
                    ->pluck('school_class_id')
                    ->toArray();
                $allowedClassIds = array_values(array_intersect($allowedClassIds, $schedClassIds));
            }

            // Optional Filter by Classroom/Section ID (intersected with teacher's allowed classes)
            if ($requestedClassId = $request->input('school_class_id')) {
                $allowedClassIds = array_values(array_intersect($allowedClassIds, [(int) $requestedClassId]));
            }

            if (empty($allowedClassIds)) {
                $query->whereRaw('1 = 0');
            } else {
                $query->whereIn('school_class_id', $allowedClassIds);
            }
        } else {
            // Admin Filter by Classroom Section or Unassigned status
            $classFilter = $request->input('school_class_id');
            if ($classFilter === 'unassigned' || $request->boolean('unassigned')) {
                $query->whereNull('school_class_id');
            } elseif (!empty($classFilter)) {
                $query->where('school_class_id', $classFilter);
            }
        }

        // 1. Text Search (Name, UUID, LRN, Email)
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('uuid', 'like', "%{$search}%")
                  ->orWhere('lrn', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        // 2. Filter by Strand
        if ($strand = $request->input('strand')) {
            $query->where(function ($q) use ($strand) {
                $q->where('strand', $strand)
                  ->orWhereHas('schoolClass', fn($cq) => $cq->where('strand', $strand));
            });
        }

        // 3. Filter by Grade Level
        if ($grade = $request->input('grade_level')) {
            $query->whereHas('schoolClass', fn($cq) => $cq->where('grade_level', $grade));
        }

        // 4. Filter by Account / Enrollment Status (Admin only)
        if (!$isTeacher && ($accStatus = $request->input('account_status', $request->input('enrollment_status')))) {
            $query->whereHas('user', function ($q) use ($accStatus) {
                $q->where('account_status', $accStatus);
            });
        }

        $perPage = (int) $request->input('per_page', 20);
        $students = $query->orderBy('name')->paginate($perPage);

        // Teacher response: strictly scoped student list without global school stats
        if ($isTeacher) {
            $sanitizedItems = collect($students->items())->map(function (Student $s) {
                return [
                    'id' => $s->id,
                    'uuid' => $s->uuid ?: $s->lrn,
                    'lrn' => $s->uuid ?: $s->lrn,
                    'name' => $s->name,
                    'email' => $s->email,
                    'school_class_id' => $s->school_class_id,
                    'school_class' => $s->schoolClass ? [
                        'id' => $s->schoolClass->id,
                        'name' => $s->schoolClass->name,
                        'grade_level' => $s->schoolClass->grade_level,
                        'section' => $s->schoolClass->section,
                        'room' => $s->schoolClass->room,
                        'strand' => $s->schoolClass->strand,
                        'track' => $s->schoolClass->track,
                    ] : null,
                    'track' => $s->track ?? $s->schoolClass?->track,
                    'strand' => $s->strand ?? $s->schoolClass?->strand,
                    'account_status' => $s->user?->account_status ?: 'active',
                    'enrollment_status' => $s->user?->account_status ?: 'active',
                ];
            })->values();

            return response()->json([
                'success' => true,
                'data' => $sanitizedItems,
                'meta' => [
                    'current_page' => $students->currentPage(),
                    'last_page' => $students->lastPage(),
                    'per_page' => $students->perPage(),
                    'total' => $students->total(),
                ],
            ]);
        }

        // Admin response: includes full student management stats
        $stats = [
            'total_students' => Student::count(),
            'enrolled_students' => Student::whereNotNull('school_class_id')
                ->where(function ($q) {
                    $q->whereDoesntHave('user')
                      ->orWhereHas('user', fn ($uq) => $uq->where('account_status', 'active'));
                })
                ->count(),
            'active_accounts' => Student::whereHas('user', fn($q) => $q->where('account_status', 'active'))->count(),
            'transferred_accounts' => Student::whereHas('user', fn($q) => $q->where('account_status', 'transferred'))->count(),
            'dropped_accounts' => Student::whereHas('user', fn($q) => $q->where('account_status', 'dropped'))->count(),
            'suspended_accounts' => Student::whereHas('user', fn($q) => $q->where('account_status', 'suspended'))->count(),
            'unassigned_students' => Student::whereNull('school_class_id')->count(),
            'sections_covered' => Student::whereNotNull('school_class_id')->distinct('school_class_id')->count('school_class_id'),
            'senior_high_students' => Student::whereHas('schoolClass', fn($q) => $q->whereIn('grade_level', [11, 12]))->count(),
        ];

        return response()->json([
            'success' => true,
            'data' => $students->items(),
            'meta' => [
                'current_page' => $students->currentPage(),
                'last_page' => $students->lastPage(),
                'per_page' => $students->perPage(),
                'total' => $students->total(),
            ],
            'stats' => $stats,
            'supported_document_types' => self::SUPPORTED_DOCUMENT_TYPES,
            'academic_tracks' => [
                'Academic Track' => ['STEM', 'HUMSS', 'ABM', 'GAS'],
                'TVL Track' => ['TVL-ICT', 'TVL-HE', 'TVL-IA'],
            ],
        ]);
    }

    /**
     * Real-time pre-submit duplicate account check.
     */
    public function checkDuplicate(Request $request): JsonResponse
    {
        $uuidOrLrn = trim($request->input('uuid', $request->input('lrn', '')));
        $email = trim($request->input('email', ''));

        if (!$uuidOrLrn && !$email) {
            return response()->json([
                'exists' => false,
                'message' => 'No lookup parameters provided.',
            ]);
        }

        if ($uuidOrLrn) {
            $existingById = Student::with(['schoolClass', 'user'])
                ->where('uuid', $uuidOrLrn)
                ->orWhere('lrn', $uuidOrLrn)
                ->first();
            if ($existingById) {
                return response()->json([
                    'exists' => true,
                    'conflict_field' => 'uuid',
                    'message' => "A student account with ID '{$uuidOrLrn}' is already registered for {$existingById->name}.",
                    'existing_student' => [
                        'id' => $existingById->id,
                        'uuid' => $existingById->uuid,
                        'name' => $existingById->name,
                        'lrn' => $existingById->lrn,
                        'email' => $existingById->email,
                        'class_name' => $existingById->schoolClass?->name ?? 'Unassigned',
                        'account_status' => $existingById->user?->account_status ?? 'active',
                    ],
                ]);
            }
        }

        if ($email) {
            $existingUser = User::where('email', $email)->first();
            $existingStudent = Student::with(['schoolClass'])->where('email', $email)->first();

            if ($existingUser || $existingStudent) {
                $name = $existingStudent?->name ?? $existingUser?->name ?? 'Existing User';
                $role = $existingUser?->role ?? 'student';

                return response()->json([
                    'exists' => true,
                    'conflict_field' => 'email',
                    'message' => "The email '{$email}' is already in use by {$name} (Role: {$role}).",
                    'existing_student' => [
                        'id' => $existingStudent?->id,
                        'uuid' => $existingStudent?->uuid,
                        'name' => $name,
                        'email' => $email,
                        'class_name' => $existingStudent?->schoolClass?->name ?? 'Unassigned',
                        'role' => $role,
                    ],
                ]);
            }
        }

        return response()->json([
            'exists' => false,
            'message' => 'Unique reference. Ready for immediate account creation.',
        ]);
    }

    /**
     * Create a student account (Admin only) with an automatically generated UUID as the source of truth.
     * Supports immediate classroom enrollment or creating an unassigned student account to enroll later.
     */
    public function provision(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'string', 'max:50', 'unique:students,uuid'],
            'lrn' => ['nullable', 'string', 'max:50', 'unique:students,lrn'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email', 'unique:students,email'],
            'school_class_id' => ['nullable', 'exists:school_classes,id'],
            'track' => ['nullable', 'string', 'max:100'],
            'strand' => ['nullable', 'string', 'max:50'],
            'document_type' => ['nullable', 'string'],
            'document_reference' => ['nullable', 'string', 'max:100'],
            'custom_temp_password' => ['nullable', 'string', 'min:6', 'max:50'],
        ]);

        $adminUser = Auth::user();
        $schoolClass = !empty($validated['school_class_id'])
            ? SchoolClass::find($validated['school_class_id'])
            : null;

        // Enforce Section Max Capacity if enrolling in a classroom
        if ($schoolClass) {
            $currentEnrolled = $schoolClass->students()->count();
            $maxCap = $schoolClass->max_capacity ?? 45;
            if ($currentEnrolled >= $maxCap) {
                return response()->json([
                    'success' => false,
                    'message' => "Section '{$schoolClass->name}' has reached its maximum capacity of {$maxCap} students ({$currentEnrolled}/{$maxCap} enrolled). Cannot enroll additional students.",
                ], 422);
            }
        }

        $generatedUuid = !empty($validated['uuid'])
            ? $validated['uuid']
            : SchoolIdGenerator::generate('student', $validated['name']);
        $effectiveLrn = !empty($validated['lrn']) ? $validated['lrn'] : $generatedUuid;
        $track = $validated['track'] ?? $schoolClass?->track;
        $strand = $validated['strand'] ?? $schoolClass?->strand;
        $docType = !empty($validated['document_type']) ? $validated['document_type'] : 'Certificate of Registration (COR)';

        return DB::transaction(function () use ($validated, $adminUser, $track, $strand, $schoolClass, $generatedUuid, $effectiveLrn, $docType) {
            $tempPassword = !empty($validated['custom_temp_password'])
                ? $validated['custom_temp_password']
                : 'SRNHS-' . date('Y') . '!' . rand(100, 999);

            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($tempPassword),
                'role' => 'student',
                'must_change_password' => true,
                'account_status' => 'active',
            ]);

            $student = Student::create([
                'uuid' => $generatedUuid,
                'user_id' => $user->id,
                'school_class_id' => $schoolClass?->id,
                'track' => $track,
                'strand' => $strand,
                'lrn' => $effectiveLrn,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'verification_status' => 'verified',
                'document_type' => $docType,
                'document_reference' => $validated['document_reference'] ?? null,
                'verified_by' => $adminUser?->id,
                'verified_at' => now(),
            ]);

            $student->load(['schoolClass', 'user', 'verifiedBy']);

            return response()->json([
                'success' => true,
                'status' => 'success',
                'message' => "Student account for {$student->name} successfully created.",
                'data' => $student,
                'student' => $student,
                'credentials' => [
                    'uuid' => $student->uuid,
                    'name' => $student->name,
                    'lrn' => $student->uuid,
                    'email' => $student->email,
                    'temporary_password' => $tempPassword,
                    'must_change_password' => true,
                    'class_name' => $student->schoolClass?->name ?? 'Unassigned',
                    'track' => $student->track,
                    'strand' => $student->strand,
                ],
            ], 201);
        });
    }

    /**
     * Display a specific student record and enrollment details.
     */
    public function show(Student $student): JsonResponse
    {
        $student->load(['schoolClass.adviser', 'user', 'verifiedBy']);

        return response()->json([
            'success' => true,
            'data' => $student,
        ]);
    }

    /**
     * Update account / enrollment status (Active, Transferred, Dropped, or Suspended).
     */
    public function updateStatus(Request $request, Student $student): JsonResponse
    {
        $validated = $request->validate([
            'account_status' => ['required_without:enrollment_status', 'nullable', 'string', 'in:active,transferred,dropped,suspended'],
            'enrollment_status' => ['required_without:account_status', 'nullable', 'string', 'in:active,transferred,dropped,suspended'],
        ]);

        $newStatus = $validated['account_status'] ?? $validated['enrollment_status'];

        if ($student->user) {
            $student->user->account_status = $newStatus;
            $student->user->save();
        }

        $student->load(['schoolClass', 'user', 'verifiedBy']);

        return response()->json([
            'success' => true,
            'status' => 'success',
            'message' => "Student account for {$student->name} is now {$newStatus}.",
            'student' => $student,
            'data' => $student,
        ]);
    }

    /**
     * Update student details, profile, or classroom enrollment.
     */
    public function update(Request $request, Student $student): JsonResponse
    {
        // Note: uuid identity is immutable once generated
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'email',
                'max:255',
                Rule::unique('students', 'email')->ignore($student->id),
                Rule::unique('users', 'email')->ignore($student->user_id),
            ],
            'school_class_id' => ['nullable', 'exists:school_classes,id'],
            'track' => ['nullable', 'string', 'max:100'],
            'strand' => ['nullable', 'string', 'max:50'],
            'account_status' => ['nullable', 'string', 'in:active,transferred,dropped,suspended'],
            'enrollment_status' => ['nullable', 'string', 'in:active,transferred,dropped,suspended'],
        ]);

        if (array_key_exists('school_class_id', $validated) && !empty($validated['school_class_id']) && (int) $validated['school_class_id'] !== (int) $student->school_class_id) {
            $targetClass = SchoolClass::find($validated['school_class_id']);
            if ($targetClass) {
                $currentEnrolled = $targetClass->students()->where('id', '!=', $student->id)->count();
                $maxCap = $targetClass->max_capacity ?? 45;
                if ($currentEnrolled >= $maxCap) {
                    return response()->json([
                        'success' => false,
                        'message' => "Section '{$targetClass->name}' has reached its maximum capacity of {$maxCap} students ({$currentEnrolled}/{$maxCap} enrolled). Cannot enroll or transfer student to a full section.",
                    ], 422);
                }

                if (empty($validated['track']) && $targetClass->track) {
                    $validated['track'] = $targetClass->track;
                }
                if (empty($validated['strand']) && $targetClass->strand) {
                    $validated['strand'] = $targetClass->strand;
                }
            }
        }

        $student->update($validated);

        if (isset($validated['name']) && $student->user) {
            $student->user->name = $validated['name'];
        }
        if (isset($validated['email']) && $student->user) {
            $student->user->email = $validated['email'];
        }
        $newStatus = $validated['account_status'] ?? $validated['enrollment_status'] ?? null;
        if ($newStatus !== null && $student->user) {
            $student->user->account_status = $newStatus;
        }
        if ($student->user && $student->user->isDirty()) {
            $student->user->save();
        }

        $student->load(['schoolClass', 'user', 'verifiedBy']);

        return response()->json([
            'success' => true,
            'message' => "Student {$student->name} updated successfully.",
            'student' => $student,
            'data' => $student,
        ]);
    }

    /**
     * Delete a student account and its associated user record.
     */
    public function destroy(Student $student): JsonResponse
    {
        $studentName = $student->name;

        DB::transaction(function () use ($student) {
            $user = $student->user;
            $student->delete();
            if ($user) {
                $user->delete();
            }
        });

        return response()->json([
            'success' => true,
            'status' => 'delete_success',
            'message' => "Student account for {$studentName} has been permanently deleted.",
        ]);
    }

    /**
     * Reset a student's login password and issue a fresh temporary password.
     */
    public function resetCredentials(Student $student): JsonResponse
    {
        $tempPassword = 'SRNHS-' . date('Y') . '!' . rand(100, 999);

        if ($student->user) {
            $student->user->update([
                'password' => Hash::make($tempPassword),
                'must_change_password' => true,
                'account_status' => 'active',
            ]);
        }

        $student->load(['schoolClass', 'user']);

        return response()->json([
            'success' => true,
            'message' => "Temporary credentials reset for {$student->name}.",
            'credentials' => [
                'uuid' => $student->uuid,
                'name' => $student->name,
                'lrn' => $student->uuid ?: $student->lrn,
                'email' => $student->email,
                'temporary_password' => $tempPassword,
                'must_change_password' => true,
                'class_name' => $student->schoolClass?->name ?? 'Unassigned',
            ],
        ]);
    }

    /**
     * Get timetable schedule for a specific student's enrolled section.
     */
    public function getStudentSchedule(Student $student): JsonResponse
    {
        $student->load(['schoolClass', 'user']);
        $classId = $student->school_class_id;
        $schoolClass = $student->schoolClass;

        if (!$classId) {
            return response()->json([
                'success' => true,
                'student' => $student,
                'class_info' => null,
                'schedules' => [],
            ]);
        }

        $schedules = Schedule::with(['subject', 'teacher', 'schoolClass'])
            ->where('school_class_id', $classId)
            ->get();

        return response()->json([
            'success' => true,
            'student' => $student,
            'class_info' => $schoolClass,
            'schedules' => $schedules,
        ]);
    }
}
