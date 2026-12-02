<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\TeachingLoad;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TeacherPortalController extends Controller
{
    /**
     * Strictly resolve the authenticated teacher's own record.
     * Prevents Teacher A from viewing Teacher B's records.
     */
    protected function getActiveTeacher(Request $request): ?Teacher
    {
        $user = Auth::user();

        if ($user && $user->role === 'teacher') {
            return Teacher::where('user_id', $user->id)->first()
                ?? Teacher::where('email', $user->email)->first();
        }

        return null;
    }

    /**
     * View "My Teaching Loads & Assignments" - Scoped strictly to authenticated teacher.
     */
    public function myLoads(Request $request): JsonResponse
    {
        $teacher = $this->getActiveTeacher($request);

        if (!$teacher) {
            return response()->json([
                'success' => false,
                'status' => 'not_found',
                'message' => 'Teacher profile not linked or found for this account.',
            ], 404);
        }

        $loads = TeachingLoad::with([
            'subject',
            'schoolClass' => fn ($q) => $q->withCount('students'),
            'schedules',
        ])
            ->where('teacher_id', $teacher->id)
            ->get();

        $schedules = Schedule::with([
            'subject',
            'schoolClass' => fn ($q) => $q->withCount('students'),
        ])
            ->where('teacher_id', $teacher->id)
            ->orderByRaw("CASE day_of_week 
                WHEN 'Monday' THEN 1 
                WHEN 'Tuesday' THEN 2 
                WHEN 'Wednesday' THEN 3 
                WHEN 'Thursday' THEN 4 
                WHEN 'Friday' THEN 5 
                ELSE 6 END")
            ->orderBy('start_time')
            ->get();

        // Build unified assignments list (Subject + Classroom/Section + Schedules)
        $assignmentsMap = [];
        foreach ($loads as $load) {
            $key = ($load->subject_id ?: 0) . '_' . ($load->school_class_id ?: 0);
            $matchingSchedules = $schedules
                ->where('subject_id', $load->subject_id)
                ->where('school_class_id', $load->school_class_id)
                ->values();

            $assignmentsMap[$key] = [
                'id' => $load->id,
                'key' => $key,
                'subject_id' => $load->subject_id,
                'school_class_id' => $load->school_class_id,
                'subject' => $load->subject,
                'school_class' => $load->schoolClass,
                'teaching_hours' => $load->teaching_hours,
                'students_count' => $load->schoolClass?->students_count ?? 0,
                'schedules' => $matchingSchedules,
                'label' => sprintf(
                    '%s — %s',
                    $load->subject?->name ?? 'Assigned Subject',
                    $load->schoolClass?->name ?? 'Assigned Section'
                ),
            ];
        }

        foreach ($schedules as $sched) {
            $key = ($sched->subject_id ?: 0) . '_' . ($sched->school_class_id ?: 0);
            if (!isset($assignmentsMap[$key])) {
                $matchingSchedules = $schedules
                    ->where('subject_id', $sched->subject_id)
                    ->where('school_class_id', $sched->school_class_id)
                    ->values();

                $assignmentsMap[$key] = [
                    'id' => 'sched_' . $sched->id,
                    'key' => $key,
                    'subject_id' => $sched->subject_id,
                    'school_class_id' => $sched->school_class_id,
                    'subject' => $sched->subject,
                    'school_class' => $sched->schoolClass,
                    'teaching_hours' => $sched->subject?->weekly_hours ?? 4,
                    'students_count' => $sched->schoolClass?->students_count ?? 0,
                    'schedules' => $matchingSchedules,
                    'label' => sprintf(
                        '%s — %s',
                        $sched->subject?->name ?? 'Assigned Subject',
                        $sched->schoolClass?->name ?? 'Assigned Section'
                    ),
                ];
            }
        }

        $totalHours = max($loads->sum('teaching_hours'), $schedules->count());

        return response()->json([
            'success' => true,
            'status' => 'success',
            'teacher' => [
                'id' => $teacher->id,
                'uuid' => $teacher->uuid ?: $teacher->employee_id,
                'employee_id' => $teacher->uuid ?: $teacher->employee_id,
                'name' => $teacher->name,
                'position' => $teacher->position,
                'specialization' => $teacher->specialization,
                'assigned_grade_level' => $teacher->assigned_grade_level,
                'email' => $teacher->email,
                'contact_number' => $teacher->contact_number,
                'max_weekly_hours' => $teacher->max_weekly_hours ?: 30,
                'total_assigned_hours' => $totalHours,
            ],
            'assignments' => array_values($assignmentsMap),
            'data' => $loads,
        ]);
    }

    /**
     * View "My Schedule" (Weekly Timetable) - Scoped strictly to authenticated teacher.
     */
    public function mySchedule(Request $request): JsonResponse
    {
        $teacher = $this->getActiveTeacher($request);

        if (!$teacher) {
            return response()->json([
                'success' => false,
                'status' => 'not_found',
                'message' => 'Teacher profile not linked or found for this account.',
            ], 404);
        }

        $schedules = Schedule::with(['subject', 'schoolClass'])
            ->where('teacher_id', $teacher->id)
            ->orderByRaw("CASE day_of_week 
                WHEN 'Monday' THEN 1 
                WHEN 'Tuesday' THEN 2 
                WHEN 'Wednesday' THEN 3 
                WHEN 'Thursday' THEN 4 
                WHEN 'Friday' THEN 5 
                ELSE 6 END")
            ->orderBy('start_time')
            ->get();

        return response()->json([
            'success' => true,
            'status' => 'success',
            'teacher' => [
                'id' => $teacher->id,
                'uuid' => $teacher->uuid ?: $teacher->employee_id,
                'employee_id' => $teacher->uuid ?: $teacher->employee_id,
                'name' => $teacher->name,
                'position' => $teacher->position,
                'specialization' => $teacher->specialization,
                'assigned_grade_level' => $teacher->assigned_grade_level,
            ],
            'data' => $schedules,
        ]);
    }

    /**
     * View "My Assigned Students" - Scoped strictly to the authenticated teacher's classes,
     * with filtering by subject_id, school_class_id, schedule_id, and search.
     */
    public function myStudents(Request $request): JsonResponse
    {
        return app(StudentProvisioningController::class)->index($request);
    }
}
