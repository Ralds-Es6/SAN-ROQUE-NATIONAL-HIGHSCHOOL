<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\SchoolYear;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingLoad;
use App\Services\ConflictDetectionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SchoolClassController extends Controller
{
    public function __construct(
        protected ConflictDetectionService $conflictService
    ) {}
    public function index(Request $request): JsonResponse
    {
        $query = SchoolClass::with(['adviser', 'students.user'])->withCount(['students', 'schedules']);

        if ($grade = $request->query('grade_level')) {
            $query->where('grade_level', $grade);
        }

        $classes = $query->orderBy('grade_level')->orderBy('section')->get();

        return response()->json([
            'success' => true,
            'data' => $classes,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:school_classes,name'],
            'grade_level' => ['required', 'integer', 'min:7', 'max:12'],
            'section' => ['required', 'string', 'max:80'],
            'adviser_id' => ['nullable', 'exists:teachers,id'],
            'room' => ['nullable', 'string', 'max:150'],
            'track' => ['nullable', 'string', 'max:100'],
            'strand' => ['nullable', 'string', 'max:50'],
            'curriculum_version' => ['nullable', 'string', 'in:MATATAG,Legacy JHS,Strengthened SHS,Legacy SHS'],
            'school_year_id' => ['nullable', 'exists:school_years,id'],
            'max_capacity' => ['nullable', 'integer', 'min:1', 'max:120'],
            'shift' => ['nullable', 'string', 'max:60'],
            'operating_days' => ['nullable', 'array'],
            'schedules' => ['nullable', 'array'],
            'schedules.*.subject_id' => ['required_with:schedules', 'exists:subjects,id'],
            'schedules.*.teacher_id' => ['nullable', 'exists:teachers,id'],
            'schedules.*.day_of_week' => ['required_with:schedules', 'string', 'in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday'],
            'schedules.*.start_time' => ['required_with:schedules', 'string'],
            'schedules.*.end_time' => ['required_with:schedules', 'string'],
            'schedules.*.room' => ['nullable', 'string', 'max:150'],
            'schedules.*.session_type' => ['nullable', 'string', 'in:lecture,laboratory,practical,remedial'],
            'schedules.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        if (empty($validated['school_year_id'])) {
            $validated['school_year_id'] = SchoolYear::active()?->id;
        }
        if (empty($validated['curriculum_version'])) {
            $sy = !empty($validated['school_year_id']) ? SchoolYear::find($validated['school_year_id']) : SchoolYear::active();
            $validated['curriculum_version'] = $sy
                ? $sy->curriculumForGrade((int) $validated['grade_level'])
                : (((int) $validated['grade_level'] >= 11) ? 'Strengthened SHS' : 'MATATAG');
        }

        if (empty($validated['max_capacity'])) {
            $validated['max_capacity'] = 45;
        }
        if (empty($validated['shift'])) {
            $validated['shift'] = 'Whole Day Shift';
        }

        // DepEd Policy Constraint: 1 Teacher can advise at most 1 Classroom Section
        if (!empty($validated['adviser_id'])) {
            $existingClass = SchoolClass::where('adviser_id', $validated['adviser_id'])->first();
            if ($existingClass) {
                return response()->json([
                    'success' => false,
                    'message' => "This teacher is already assigned as Class Adviser to \"{$existingClass->name}\". Under DepEd regulations, a teacher can advise at most one class section.",
                ], 422);
            }
        }

        $scheduleItems = $validated['schedules'] ?? [];
        unset($validated['schedules']);

        DB::beginTransaction();
        try {
            $class = SchoolClass::create($validated);

            foreach ($scheduleItems as $idx => $item) {
                $startTime = substr(trim($item['start_time']), 0, 5);
                $endTime = substr(trim($item['end_time']), 0, 5);

                if ($endTime <= $startTime) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'message' => "Timetable slot #" . ($idx + 1) . " ({$item['day_of_week']}): end time must be later than start time.",
                    ], 422);
                }

                $teacherId = !empty($item['teacher_id']) ? (int) $item['teacher_id'] : null;
                $teacherModel = $teacherId ? Teacher::find($teacherId) : null;
                $subjectModel = Subject::with(['gradeLevelModels'])->find($item['subject_id']);

                if (!$subjectModel) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'validation',
                        'message' => "Subject Error: Selected subject was not found in Subject Management.",
                    ], 422);
                }

                if ((int) $class->grade_level >= 11 && $subjectModel->strand && $class->strand && $subjectModel->strand !== $class->strand) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'validation',
                        'message' => "SHS Track/Strand Error: \"{$subjectModel->name}\" is assigned to {$subjectModel->strand}, whereas {$class->name} belongs to {$class->strand}.",
                    ], 422);
                }

                if (!$subjectModel->appliesToGrade((int) $class->grade_level)) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'conflict',
                        'message' => "Grade-Level Applicability Error: {$subjectModel->name} does not apply to Grade {$class->grade_level}.",
                    ], 422);
                }

                $classCurriculum = $class->resolveEffectiveCurriculumVersion();
                if ($subjectModel->curriculum_version && $classCurriculum && $subjectModel->curriculum_version !== $classCurriculum) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'validation',
                        'message' => "Curriculum Mismatch Error: \"{$subjectModel->name}\" belongs to {$subjectModel->curriculum_version}, whereas {$class->name} uses {$classCurriculum}.",
                    ], 422);
                }

                if ($teacherModel && !$teacherModel->isAuthorizedForGrade((int) $class->grade_level)) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'conflict',
                        'message' => "Grade-Level Constraint Error: {$teacherModel->name} is assigned to Grade {$teacherModel->assigned_grade_level} and cannot teach Grade {$class->grade_level} classes.",
                    ], 422);
                }

                if ($teacherModel && !$teacherModel->isAuthorizedForSubject((int) $subjectModel->id)) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'conflict',
                        'message' => "Role Subject Authorization Error: {$teacherModel->name} is not qualified to handle {$subjectModel->name}.",
                    ], 422);
                }

                $slotRoom = !empty($item['room']) ? trim($item['room']) : ($class->room ?: 'Room TBA');

                $conflictCheck = $this->conflictService->checkConflict(
                    $teacherId ?? 0,
                    (int) $class->id,
                    $item['day_of_week'],
                    $startTime,
                    $endTime,
                    $slotRoom
                );

                if ($conflictCheck['has_conflict']) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'status' => 'conflict',
                        'message' => $conflictCheck['conflicts'][0]['message'] ?? 'Schedule conflict detected.',
                        'conflicts' => $conflictCheck['conflicts'],
                    ], 422);
                }

                $load = TeachingLoad::firstOrCreate(
                    [
                        'teacher_id' => $teacherId,
                        'subject_id' => $item['subject_id'],
                        'school_class_id' => $class->id,
                    ],
                    [
                        'academic_year' => '2026-2027',
                        'semester_or_quarter' => '1st Quarter',
                        'teaching_hours' => $subjectModel->weekly_hours ?? 4,
                    ]
                );

                Schedule::create([
                    'teaching_load_id' => $load->id,
                    'teacher_id' => $teacherId,
                    'subject_id' => $item['subject_id'],
                    'school_class_id' => $class->id,
                    'day_of_week' => $item['day_of_week'],
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                    'room' => $slotRoom,
                    'session_type' => $item['session_type'] ?? 'lecture',
                    'notes' => $item['notes'] ?? null,
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => count($scheduleItems) > 0
                    ? 'Classroom and timetable schedules created successfully.'
                    : 'Classroom section created successfully.',
                'data' => $class->load(['adviser', 'schedules.teacher', 'schedules.subject'])->loadCount(['students', 'schedules']),
            ], 201);
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Failed to create classroom and timetable: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function show(int $id): JsonResponse
    {
        $schoolClass = SchoolClass::with([
            'adviser',
            'students.user',
            'teachingLoads.teacher',
            'teachingLoads.subject',
            'schedules.teacher',
            'schedules.subject',
        ])->withCount(['students', 'schedules'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $schoolClass,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $schoolClass = SchoolClass::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120', 'unique:school_classes,name,' . $schoolClass->id],
            'grade_level' => ['sometimes', 'integer', 'min:7', 'max:12'],
            'section' => ['sometimes', 'string', 'max:80'],
            'adviser_id' => ['nullable', 'exists:teachers,id'],
            'room' => ['nullable', 'string', 'max:150'],
            'track' => ['nullable', 'string', 'max:100'],
            'strand' => ['nullable', 'string', 'max:50'],
            'curriculum_version' => ['nullable', 'string', 'in:MATATAG,Legacy JHS,Strengthened SHS,Legacy SHS'],
            'school_year_id' => ['nullable', 'exists:school_years,id'],
            'max_capacity' => ['nullable', 'integer', 'min:1', 'max:120'],
            'shift' => ['nullable', 'string', 'max:60'],
            'operating_days' => ['nullable', 'array'],
        ]);

        // DepEd Policy Constraint: 1 Teacher can advise at most 1 Classroom Section
        if (array_key_exists('adviser_id', $validated) && !empty($validated['adviser_id'])) {
            $existingClass = SchoolClass::where('adviser_id', $validated['adviser_id'])
                ->where('id', '!=', $id)
                ->first();
            if ($existingClass) {
                return response()->json([
                    'success' => false,
                    'message' => "This teacher is already assigned as Class Adviser to \"{$existingClass->name}\". Under DepEd regulations, a teacher can advise at most one class section.",
                ], 422);
            }
        }

        $schoolClass->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Classroom settings updated successfully.',
            'data' => $schoolClass->fresh(['adviser', 'students.user'])->loadCount(['students', 'schedules']),
        ]);
    }

    public function enrollStudents(Request $request, int $id): JsonResponse
    {
        $schoolClass = SchoolClass::find($id);
        if (!$schoolClass) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot enroll student: classroom section does not exist or is inactive.',
            ], 404);
        }

        $validated = $request->validate([
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['integer', 'exists:students,id'],
        ]);

        $ids = [];
        if (!empty($validated['student_id'])) {
            $ids[] = (int) $validated['student_id'];
        }
        if (!empty($validated['student_ids']) && is_array($validated['student_ids'])) {
            $ids = array_values(array_unique(array_merge($ids, array_map('intval', $validated['student_ids']))));
        }

        if (empty($ids)) {
            return response()->json([
                'success' => false,
                'message' => 'Please select at least one valid student account to enroll.',
            ], 422);
        }

        $studentsToEnroll = Student::whereIn('id', $ids)->get();

        // Prevent duplicate active enrollment in the same classroom
        $alreadyEnrolled = $studentsToEnroll->filter(fn (Student $s) => (int) $s->school_class_id === (int) $schoolClass->id);
        if ($alreadyEnrolled->isNotEmpty()) {
            $dup = $alreadyEnrolled->first();
            return response()->json([
                'success' => false,
                'message' => "{$dup->name} is already actively enrolled in {$schoolClass->name}.",
            ], 422);
        }

        // Prevent unintended assignment to multiple active classrooms unless explicit transfer is requested
        $allowTransfer = (bool) $request->boolean('allow_transfer', false);
        if (!$allowTransfer) {
            $enrolledElsewhere = $studentsToEnroll->filter(
                fn (Student $s) => !empty($s->school_class_id) && (int) $s->school_class_id !== (int) $schoolClass->id
            );
            if ($enrolledElsewhere->isNotEmpty()) {
                $conflictStudent = $enrolledElsewhere->first();
                $currentClass = SchoolClass::find($conflictStudent->school_class_id);
                $currentClassName = $currentClass?->name ?? 'another section';
                return response()->json([
                    'success' => false,
                    'message' => "{$conflictStudent->name} is already actively enrolled in {$currentClassName}. A student can only have one active classroom enrollment at a time.",
                ], 422);
            }
        }

        $newStudents = $studentsToEnroll->filter(fn (Student $s) => (int) $s->school_class_id !== (int) $schoolClass->id);
        $currentEnrolled = $schoolClass->students()->count();
        $maxCap = $schoolClass->max_capacity ?? 45;

        if ($currentEnrolled + $newStudents->count() > $maxCap) {
            return response()->json([
                'success' => false,
                'message' => "Section '{$schoolClass->name}' has a maximum capacity of {$maxCap} students ({$currentEnrolled}/{$maxCap} currently enrolled). Cannot enroll {$newStudents->count()} additional student(s).",
            ], 422);
        }

        DB::transaction(function () use ($newStudents, $schoolClass) {
            foreach ($newStudents as $student) {
                $student->update([
                    'school_class_id' => $schoolClass->id,
                    'track' => $schoolClass->track ?? $student->track,
                    'strand' => $schoolClass->strand ?? $student->strand,
                ]);
            }
        });

        return response()->json([
            'success' => true,
            'enrolled_count' => $newStudents->count(),
            'message' => "Successfully enrolled {$newStudents->count()} student(s) in {$schoolClass->name}.",
            'data' => $schoolClass->fresh(['adviser', 'students.user'])->loadCount(['students', 'schedules']),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $schoolClass = SchoolClass::findOrFail($id);

        DB::transaction(function () use ($schoolClass) {
            // Unassign enrolled students so their accounts remain intact
            Student::where('school_class_id', $schoolClass->id)->update(['school_class_id' => null]);
            $schoolClass->delete();
        });

        return response()->json([
            'success' => true,
            'message' => 'Classroom section removed successfully.',
        ]);
    }
}
