<?php

namespace App\Services;

use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;

class WorkloadMonitoringService
{
    /**
     * Compute duration in hours between HH:MM start and end times.
     */
    private function computeHours(?string $startTime, ?string $endTime): float
    {
        if (!$startTime || !$endTime) {
            return 0.0;
        }
        $startParts = explode(':', substr(trim($startTime), 0, 5));
        $endParts = explode(':', substr(trim($endTime), 0, 5));
        if (count($startParts) < 2 || count($endParts) < 2) {
            return 0.0;
        }
        $startMins = ((int) $startParts[0]) * 60 + (int) $startParts[1];
        $endMins = ((int) $endParts[0]) * 60 + (int) $endParts[1];
        if ($endMins <= $startMins) {
            return 0.0;
        }
        return round(($endMins - $startMins) / 60, 2);
    }

    /**
     * Get aggregate institutional analytics and per-day / weekly teaching load summaries for all teachers.
     */
    public function getWorkloadOverview(?string $academicYear = '2026-2027', ?string $term = '1st Quarter'): array
    {
        $days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
        $teachers = Teacher::with(['schedules.subject', 'schedules.schoolClass'])->orderBy('name')->get();
        $allSchedules = Schedule::all();
        $allClasses = SchoolClass::withCount('students')->get();

        $summaries = [];
        $totalTeachingHours = 0.0;

        foreach ($teachers as $teacher) {
            $dailyHours = array_fill_keys($days, 0.0);
            $dailyClasses = array_fill_keys($days, 0);
            $sectionIds = [];
            $subjectIds = [];

            foreach ($teacher->schedules as $schedule) {
                $day = $schedule->day_of_week;
                if (isset($dailyHours[$day])) {
                    $hrs = $this->computeHours($schedule->start_time, $schedule->end_time);
                    $dailyHours[$day] = round($dailyHours[$day] + $hrs, 2);
                    $dailyClasses[$day]++;
                }
                if ($schedule->school_class_id) {
                    $sectionIds[$schedule->school_class_id] = true;
                }
                if ($schedule->subject_id) {
                    $subjectIds[$schedule->subject_id] = true;
                }
            }

            $weeklyHours = round(array_sum($dailyHours), 2);
            $weeklyClasses = array_sum($dailyClasses);
            $totalTeachingHours = round($totalTeachingHours + $weeklyHours, 2);

            $summaries[] = [
                'id' => $teacher->id,
                'teacher_id' => $teacher->id,
                'uuid' => $teacher->uuid,
                'name' => $teacher->name,
                'employee_id' => $teacher->employee_id,
                'email' => $teacher->email,
                'position' => $teacher->position,
                'specialization' => $teacher->specialization,
                'department' => $teacher->department,
                'assigned_grade_level' => $teacher->assigned_grade_level,
                'daily_hours' => $dailyHours,
                'daily_classes' => $dailyClasses,
                'weekly_hours' => $weeklyHours,
                'weekly_classes' => $weeklyClasses,
                'total_hours' => $weeklyHours,
                'assigned_hours' => $weeklyHours,
                'sections_count' => count($sectionIds),
                'subjects_count' => count($subjectIds),
            ];
        }

        // School-wide Mon-Fri schedule distribution
        $weeklyDayDistribution = [];
        foreach ($days as $day) {
            $dayScheds = $allSchedules->where('day_of_week', $day);
            $dayHours = 0.0;
            foreach ($dayScheds as $s) {
                $dayHours += $this->computeHours($s->start_time, $s->end_time);
            }
            $weeklyDayDistribution[] = [
                'day' => $day,
                'sessions' => $dayScheds->count(),
                'hours' => round($dayHours, 2),
            ];
        }

        $gradeLevelDistribution = [];
        foreach ([7, 8, 9, 10, 11, 12] as $gl) {
            $gradeClasses = $allClasses->filter(fn ($c) => (int) $c->grade_level === $gl);
            $gradeLevelDistribution[] = [
                'grade_level' => $gl,
                'label' => "Grade {$gl}",
                'sections' => $gradeClasses->count(),
                'students' => (int) $gradeClasses->sum('students_count'),
                'capacity' => (int) $gradeClasses->sum(fn ($c) => $c->max_capacity ?: 45),
            ];
        }

        $totalStudents = Student::count();
        $enrolledStudents = Student::whereNotNull('school_class_id')
            ->where(function ($q) {
                $q->whereDoesntHave('user')
                  ->orWhereHas('user', fn ($uq) => $uq->where('account_status', 'active'));
            })
            ->count();
        $unassignedStudents = Student::whereNull('school_class_id')->count();
        $totalCapacity = (int) $allClasses->sum(fn ($c) => $c->max_capacity ?: 45);
        $jhsClasses = $allClasses->filter(fn ($c) => (int) $c->grade_level <= 10)->count();
        $shsClasses = $allClasses->filter(fn ($c) => (int) $c->grade_level >= 11)->count();
        $jhsTeachers = $teachers->filter(fn ($t) => in_array('JHS', $t->normalized_departments ?? [], true))->count();
        $shsTeachers = $teachers->filter(fn ($t) => in_array('SHS', $t->normalized_departments ?? [], true))->count();

        return [
            'academic_year' => $academicYear,
            'term' => $term,
            'total_teachers' => $teachers->count(),
            'jhs_teachers' => $jhsTeachers,
            'shs_teachers' => $shsTeachers,
            'total_students' => $totalStudents,
            'enrolled_students' => $enrolledStudents,
            'unassigned_students' => $unassignedStudents,
            'total_classes' => $allClasses->count(),
            'jhs_classes' => $jhsClasses,
            'shs_classes' => $shsClasses,
            'total_capacity' => $totalCapacity,
            'total_subjects' => Subject::count(),
            'total_schedules' => $allSchedules->count(),
            'tba_schedules' => $allSchedules->whereNull('teacher_id')->count(),
            'total_teaching_hours' => $totalTeachingHours,
            'weekly_day_distribution' => $weeklyDayDistribution,
            'grade_level_distribution' => $gradeLevelDistribution,
            'teacher_summaries' => $summaries,
        ];
    }
}
