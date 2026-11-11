<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    /**
     * Generate printable faculty or class timetable schedule report.
     */
    public function schedulesReport(Request $request): JsonResponse
    {
        $type = $request->query('type', 'class'); // 'class' or 'teacher'
        $id = $request->query('id');

        $query = Schedule::with(['teacher', 'subject', 'schoolClass']);

        if ($type === 'teacher' && $id) {
            $query->where('teacher_id', $id);
            $target = Teacher::find($id);
            $targetName = $target ? $target->name . ' (' . $target->position . ')' : 'All Teachers';
        } elseif ($type === 'class' && $id) {
            $query->where('school_class_id', $id);
            $target = SchoolClass::find($id);
            $targetName = $target ? $target->name . ' (Room: ' . $target->room . ')' : 'All Classes';
        } else {
            $targetName = 'Institutional Master Schedule';
        }

        $schedules = $query->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        return response()->json([
            'success' => true,
            'report_title' => 'Official Class / Faculty Timetable Schedule Report',
            'school_name' => 'San Roque National High School',
            'academic_year' => '2026-2027',
            'term' => '1st Quarter',
            'target_name' => $targetName,
            'generated_at' => now()->format('F d, Y h:i A'),
            'total_sessions' => $schedules->count(),
            'data' => $schedules,
        ]);
    }

    /**
     * Institutional scheduling & enrollment summary report.
     */
    public function performanceSummary(): JsonResponse
    {
        $classes = SchoolClass::with('adviser')->withCount(['students', 'schedules'])->get();
        $classMetrics = $classes->map(function ($c) {
            return [
                'class_id' => $c->id,
                'name' => $c->name,
                'grade_level' => $c->grade_level,
                'adviser_name' => $c->adviser ? $c->adviser->name : 'Unassigned',
                'room' => $c->room ?: 'TBA',
                'students_count' => $c->students_count,
                'schedules_count' => $c->schedules_count,
                'schedule_status' => $c->schedules_count >= 5 ? 'Scheduled' : ($c->schedules_count > 0 ? 'Partial' : 'Pending'),
            ];
        });

        $subjects = Subject::withCount(['teachingLoads', 'schedules'])->get()->map(function ($s) {
            return [
                'subject_id' => $s->id,
                'code' => $s->code,
                'name' => $s->name,
                'teaching_loads_count' => $s->teaching_loads_count,
                'schedules_count' => $s->schedules_count,
            ];
        });

        return response()->json([
            'success' => true,
            'report_title' => 'San Roque NHS Institutional Scheduling & Enrollment Summary',
            'school_name' => 'San Roque National High School',
            'academic_year' => '2026-2027',
            'generated_at' => now()->format('F d, Y h:i A'),
            'total_students' => Student::count(),
            'total_teachers' => Teacher::count(),
            'total_classes' => SchoolClass::count(),
            'total_schedules' => Schedule::count(),
            'classes' => $classMetrics,
            'subjects' => $subjects,
        ]);
    }
}
