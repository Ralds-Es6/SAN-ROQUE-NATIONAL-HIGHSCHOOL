<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GradeLevel;
use App\Models\SchoolYear;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SubjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $activeSchoolYear = SchoolYear::active();

        $query = Subject::with([
            'gradeLevelModels',
            'prerequisites:id,code,name',
        ]);

        if ($grade = $request->query('grade_level')) {
            $gradeInt = (int) $grade;
            $query->where(function ($q) use ($gradeInt) {
                $q->whereHas('gradeLevelModels', fn ($gq) => $gq->where('level', $gradeInt))
                  ->orWhere('grade_level', $gradeInt);
            });
        }

        if ($keyStage = $request->query('key_stage')) {
            $query->where('key_stage', $keyStage);
        }

        if ($edLevel = $request->query('education_level')) {
            $query->where('education_level', $edLevel);
        }

        if ($curriculum = $request->query('curriculum_version')) {
            $query->where('curriculum_version', $curriculum);
        }

        if ($learningArea = $request->query('learning_area')) {
            $query->where('learning_area', $learningArea);
        }

        if ($track = $request->query('track')) {
            if ($track === 'none') {
                $query->whereNull('track');
            } else {
                $query->where('track', $track);
            }
        }

        if ($strand = $request->query('strand')) {
            $query->where('strand', $strand);
        }

        if ($cluster = $request->query('cluster')) {
            $query->where('cluster', $cluster);
        }

        if ($type = $request->query('subject_type')) {
            $query->where('subject_type', $type);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('code', 'like', "%{$search}%")
                  ->orWhere('name', 'like', "%{$search}%")
                  ->orWhere('learning_area', 'like', "%{$search}%")
                  ->orWhere('cluster', 'like', "%{$search}%")
                  ->orWhere('strand', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Order JHS MATATAG subjects first, then Senior High, sorted cleanly by grade & code
        $query->orderByRaw("CASE WHEN education_level = 'Junior High' THEN 0 ELSE 1 END")
            ->orderBy('grade_level')
            ->orderBy('code');

        if ($request->boolean('paginate')) {
            $perPage = max(5, min(100, (int) $request->query('per_page', 10)));
            $paginated = $query->paginate($perPage);

            return response()->json([
                'success' => true,
                'data' => $paginated->items(),
                'meta' => [
                    'current_page' => $paginated->currentPage(),
                    'last_page' => $paginated->lastPage(),
                    'per_page' => $paginated->perPage(),
                    'total' => $paginated->total(),
                ],
                'filter_options' => $this->getFilterMetadata($activeSchoolYear),
            ]);
        }

        $subjects = $query->get();

        return response()->json([
            'success' => true,
            'data' => $subjects,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateSubjectPayload($request);
        $gradeEntries = $this->normalizeGradeEntries($validated['grade_levels']);
        $gradeNumbers = array_column($gradeEntries, 'level');

        if ($errorResp = $this->validateCurriculumAndDuplicates($validated, $gradeNumbers)) {
            return $errorResp;
        }

        $isShs = $validated['education_level'] === 'Senior High';
        $keyStage = $isShs ? 'Key Stage 4' : 'Key Stage 3';
        $learningArea = trim((string) ($validated['learning_area'] ?? ''))
            ?: ($isShs ? ($validated['cluster'] ?? $validated['subject_type']) : trim($validated['name']));

        $subject = DB::transaction(function () use ($validated, $gradeEntries, $gradeNumbers, $isShs, $keyStage, $learningArea) {
            $subject = Subject::create([
                'code' => strtoupper(trim($validated['code'])),
                'name' => trim($validated['name']),
                'description' => $validated['description'] ?? null,
                'education_level' => $validated['education_level'],
                'key_stage' => $keyStage,
                'learning_area' => $learningArea,
                'curriculum_version' => $validated['curriculum_version'],
                'subject_type' => $validated['subject_type'],
                'track' => $isShs && !empty($validated['track']) ? trim($validated['track']) : null,
                'cluster' => $isShs && !empty($validated['cluster']) ? trim($validated['cluster']) : null,
                'strand' => $isShs && !empty($validated['strand']) ? trim($validated['strand']) : null,
                'nc_equivalent' => $isShs && !empty($validated['nc_equivalent']) ? trim($validated['nc_equivalent']) : null,
                'grade_level' => min($gradeNumbers),
                'weekly_hours' => $validated['weekly_hours'] ?? 4,
                'color' => $validated['color'] ?? '#059669',
                'needs_review' => false,
                'is_national_reference' => false,
            ]);

            $activeSy = SchoolYear::active();
            $this->syncGradeLevels($subject, $gradeEntries, $activeSy?->id);
            $this->syncPrerequisites($subject, $validated['prerequisite_ids'] ?? []);

            return $subject;
        });

        $subject->load(['gradeLevelModels', 'prerequisites:id,code,name']);

        return response()->json([
            'success' => true,
            'message' => "Subject \"{$subject->name}\" added to Subject Management.",
            'data' => $subject,
        ], 201);
    }

    public function show(Subject $subject): JsonResponse
    {
        $subject->load([
            'gradeLevelModels',
            'prerequisites:id,code,name',
            'qualifiedTeachers:id,name,employee_id,position',
        ])->loadCount(['schedules', 'teachingLoads']);

        return response()->json([
            'success' => true,
            'data' => $subject,
        ]);
    }

    public function update(Request $request, Subject $subject): JsonResponse
    {
        $validated = $this->validateSubjectPayload($request, $subject->id);
        $gradeEntries = $this->normalizeGradeEntries($validated['grade_levels']);
        $newGradeNumbers = array_column($gradeEntries, 'level');

        if ($errorResp = $this->validateCurriculumAndDuplicates($validated, $newGradeNumbers, $subject->id)) {
            return $errorResp;
        }

        // Guard against removing grades or changing curriculum version that are actively used in saved schedules
        $scheduledClasses = $subject->schedules()->with('schoolClass:id,name,grade_level,curriculum_version')->get()
            ->pluck('schoolClass')
            ->filter()
            ->unique('id');

        foreach ($scheduledClasses as $cls) {
            if (!in_array((int) $cls->grade_level, $newGradeNumbers, true)) {
                return response()->json([
                    'success' => false,
                    'message' => "Cannot remove Grade {$cls->grade_level} applicability: \"{$subject->name}\" is currently scheduled in {$cls->name}.",
                ], 422);
            }
            $effectiveCurriculum = $cls->resolveEffectiveCurriculumVersion();
            if ($effectiveCurriculum && $validated['curriculum_version'] !== $effectiveCurriculum) {
                return response()->json([
                    'success' => false,
                    'message' => "Cannot change curriculum version to {$validated['curriculum_version']}: {$cls->name} uses {$effectiveCurriculum} and actively schedules this subject.",
                ], 422);
            }
        }

        $isShs = $validated['education_level'] === 'Senior High';
        $keyStage = $isShs ? 'Key Stage 4' : 'Key Stage 3';
        $learningArea = trim((string) ($validated['learning_area'] ?? ''))
            ?: ($isShs ? ($validated['cluster'] ?? $validated['subject_type']) : trim($validated['name']));

        DB::transaction(function () use ($subject, $validated, $gradeEntries, $newGradeNumbers, $isShs, $keyStage, $learningArea) {
            $subject->update([
                'code' => strtoupper(trim($validated['code'])),
                'name' => trim($validated['name']),
                'description' => $validated['description'] ?? null,
                'education_level' => $validated['education_level'],
                'key_stage' => $keyStage,
                'learning_area' => $learningArea,
                'curriculum_version' => $validated['curriculum_version'],
                'subject_type' => $validated['subject_type'],
                'track' => $isShs && !empty($validated['track']) ? trim($validated['track']) : null,
                'cluster' => $isShs && !empty($validated['cluster']) ? trim($validated['cluster']) : null,
                'strand' => $isShs && !empty($validated['strand']) ? trim($validated['strand']) : null,
                'nc_equivalent' => $isShs && !empty($validated['nc_equivalent']) ? trim($validated['nc_equivalent']) : null,
                'grade_level' => min($newGradeNumbers),
                'weekly_hours' => $validated['weekly_hours'] ?? $subject->weekly_hours ?? 4,
                'color' => $validated['color'] ?? $subject->color ?? '#059669',
            ]);

            $activeSy = SchoolYear::active();
            $this->syncGradeLevels($subject, $gradeEntries, $activeSy?->id);
            $this->syncPrerequisites($subject, $validated['prerequisite_ids'] ?? []);
        });

        $subject->load(['gradeLevelModels', 'prerequisites:id,code,name']);

        return response()->json([
            'success' => true,
            'message' => "Subject \"{$subject->name}\" updated successfully.",
            'data' => $subject,
        ]);
    }

    public function destroy(Subject $subject): JsonResponse
    {
        $dependencies = [];
        if ($subject->schedules()->exists()) {
            $dependencies[] = 'classroom schedules';
        }
        if ($subject->teachingLoads()->exists()) {
            $dependencies[] = 'teaching loads';
        }
        if ($subject->qualifiedTeachers()->exists()) {
            $dependencies[] = 'teacher subject qualifications';
        }

        if (!empty($dependencies)) {
            return response()->json([
                'success' => false,
                'message' => "Cannot delete \"{$subject->name}\" ({$subject->code}) because it is currently referenced by " . implode(', ', $dependencies) . '. Remove those assignments first to preserve academic history.',
            ], 422);
        }

        DB::transaction(function () use ($subject) {
            $subject->subjectGradeLevelEntries()->delete();
            $subject->prerequisites()->detach();
            $subject->dependentSubjects()->detach();
            $subject->delete();
        });

        return response()->json([
            'success' => true,
            'message' => "Subject \"{$subject->name}\" deleted from Subject Management.",
        ]);
    }

    private function validateSubjectPayload(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'code' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('subjects', 'code')->ignore($ignoreId),
            ],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'education_level' => ['required', 'string', Rule::in(['Junior High', 'Senior High'])],
            'key_stage' => ['nullable', 'string', Rule::in(['Key Stage 3', 'Key Stage 4'])],
            'learning_area' => ['nullable', 'string', 'max:120'],
            'curriculum_version' => ['required', 'string', Rule::in(['MATATAG', 'Strengthened SHS', 'Legacy SHS'])],
            'subject_type' => ['required', 'string', Rule::in(['Learning Area', 'Core', 'Applied', 'Elective', 'Specialized'])],
            'track' => ['nullable', 'string', 'max:60'],
            'cluster' => ['nullable', 'string', 'max:120'],
            'strand' => ['nullable', 'string', 'max:50'],
            'nc_equivalent' => ['nullable', 'string', 'max:80'],
            'weekly_hours' => ['nullable', 'integer', 'min:1', 'max:12'],
            'color' => ['nullable', 'string', 'max:20'],
            'grade_levels' => ['required', 'array', 'min:1'],
            'grade_levels.*' => ['required'],
            'prerequisite_ids' => ['nullable', 'array'],
            'prerequisite_ids.*' => ['integer', 'exists:subjects,id'],
        ]);
    }

    private function validateCurriculumAndDuplicates(array &$validated, array $gradeNumbers, ?int $ignoreId = null): ?JsonResponse
    {
        $isJhs = $validated['education_level'] === 'Junior High';
        $hasJhsGrades = !empty(array_filter($gradeNumbers, fn ($g) => $g >= 7 && $g <= 10));
        $hasShsGrades = !empty(array_filter($gradeNumbers, fn ($g) => $g >= 11 && $g <= 12));

        if ($isJhs && ($hasShsGrades || !$hasJhsGrades)) {
            return response()->json([
                'success' => false,
                'message' => 'Junior High School (Key Stage 3) subjects must strictly apply to Grades 7–10.',
                'errors' => ['grade_levels' => ['Select only Grades 7–10 for Junior High School.']],
            ], 422);
        }

        if (!$isJhs && ($hasJhsGrades || !$hasShsGrades)) {
            return response()->json([
                'success' => false,
                'message' => 'Senior High School (Key Stage 4) subjects must strictly apply to Grades 11–12.',
                'errors' => ['grade_levels' => ['Select only Grades 11–12 for Senior High School.']],
            ], 422);
        }

        if ($isJhs && $validated['curriculum_version'] !== 'MATATAG') {
            return response()->json([
                'success' => false,
                'message' => 'Junior High School (Grades 7–10) must use the DepEd MATATAG Curriculum.',
                'errors' => ['curriculum_version' => ['Junior High School (Grades 7–10) uses MATATAG.']],
            ], 422);
        }

        if (!$isJhs && $validated['curriculum_version'] === 'MATATAG') {
            return response()->json([
                'success' => false,
                'message' => 'Senior High School (Grades 11–12) cannot be classified as MATATAG. Use Strengthened SHS or Legacy SHS.',
                'errors' => ['curriculum_version' => ['Select Strengthened SHS or Legacy SHS for Senior High School.']],
            ], 422);
        }

        // Generate a clean unique code if omitted for school-specific entries
        if (empty(trim((string) ($validated['code'] ?? '')))) {
            $prefix = $isJhs ? 'JHS-' : 'SHS-';
            $slug = strtoupper(preg_replace('/[^A-Za-z0-9]+/', '', substr($validated['name'], 0, 8)));
            $candidate = $prefix . ($slug ?: 'SUBJ');
            $suffix = 1;
            $base = $candidate;
            while (Subject::where('code', $candidate)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
                $candidate = "{$base}-{$suffix}";
                $suffix++;
            }
            $validated['code'] = $candidate;
        }

        // Prevent duplicate subject names within the same curriculum & education level (and optional strand)
        $dupQuery = Subject::whereRaw('LOWER(name) = ?', [mb_strtolower(trim($validated['name']))])
            ->where('education_level', $validated['education_level'])
            ->where('curriculum_version', $validated['curriculum_version']);

        if (!$isJhs && !empty($validated['strand'])) {
            $dupQuery->where('strand', trim($validated['strand']));
        }
        if ($ignoreId) {
            $dupQuery->where('id', '!=', $ignoreId);
        }

        if ($dupQuery->exists()) {
            return response()->json([
                'success' => false,
                'message' => "Duplicate Subject Error: \"{$validated['name']}\" already exists under {$validated['curriculum_version']} ({$validated['education_level']}).",
                'errors' => ['name' => ['A subject with this name already exists in this curriculum.']],
            ], 422);
        }

        return null;
    }

    private function normalizeGradeEntries(array $rawGradeLevels): array
    {
        $entries = [];
        foreach ($rawGradeLevels as $item) {
            if (is_array($item)) {
                $lvl = (int) ($item['grade_level'] ?? $item['level'] ?? 0);
                $sem = !empty($item['semester']) ? trim((string) $item['semester']) : null;
            } else {
                $lvl = (int) $item;
                $sem = null;
            }
            if ($lvl < 7 || $lvl > 12) {
                abort(422, 'Elementary grade levels (Grades 1–6) are not supported. Only Grades 7–12 are allowed.');
            }
            $key = "{$lvl}::" . ($sem ?? '');
            $entries[$key] = ['level' => $lvl, 'semester' => $sem];
        }

        if (empty($entries)) {
            abort(422, 'At least one valid grade level (Grades 7–12) is required.');
        }

        return array_values($entries);
    }

    private function syncGradeLevels(Subject $subject, array $gradeEntries, ?int $schoolYearId): void
    {
        $gradeLevelMap = GradeLevel::pluck('id', 'level');
        $subject->subjectGradeLevelEntries()->delete();

        foreach ($gradeEntries as $entry) {
            $glId = $gradeLevelMap[$entry['level']] ?? null;
            if (!$glId) {
                continue;
            }
            $subject->subjectGradeLevelEntries()->create([
                'grade_level_id' => $glId,
                'school_year_id' => $schoolYearId,
                'semester' => $entry['semester'],
            ]);
        }
    }

    private function syncPrerequisites(Subject $subject, array $prereqIds): void
    {
        $cleanIds = array_values(array_unique(array_filter(
            array_map('intval', $prereqIds),
            fn ($id) => $id > 0 && $id !== $subject->id
        )));
        $subject->prerequisites()->sync($cleanIds);
    }

    private function getFilterMetadata(?SchoolYear $activeSchoolYear): array
    {
        return [
            'curriculum_versions' => ['MATATAG', 'Strengthened SHS', 'Legacy SHS'],
            'education_levels' => ['Junior High', 'Senior High'],
            'key_stages' => ['Key Stage 3', 'Key Stage 4'],
            'learning_areas' => Subject::whereNotNull('learning_area')->distinct()->orderBy('learning_area')->pluck('learning_area')->values()->all(),
            'subject_types' => ['Learning Area', 'Core', 'Applied', 'Elective', 'Specialized'],
            'tracks' => Subject::whereNotNull('track')->distinct()->orderBy('track')->pluck('track')->values()->all(),
            'strands' => Subject::whereNotNull('strand')->distinct()->orderBy('strand')->pluck('strand')->values()->all(),
            'clusters' => Subject::whereNotNull('cluster')->distinct()->orderBy('cluster')->pluck('cluster')->values()->all(),
            'school_years' => SchoolYear::orderByDesc('is_active')->orderByDesc('name')->get(),
            'active_school_year' => $activeSchoolYear,
        ];
    }
}
