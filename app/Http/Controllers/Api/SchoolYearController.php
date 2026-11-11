<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SchoolYear;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SchoolYearController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => SchoolYear::orderByDesc('is_active')->orderByDesc('name')->get(),
            'active' => SchoolYear::active(),
        ]);
    }

    public function update(Request $request, SchoolYear $schoolYear): JsonResponse
    {
        $validated = $request->validate([
            'shs_grade12_is_pilot' => ['sometimes', 'boolean'],
            'jhs_matatag_grades' => ['sometimes', 'array'],
            'jhs_matatag_grades.*' => ['integer', 'min:7', 'max:10'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (!empty($validated['is_active'])) {
            SchoolYear::where('id', '!=', $schoolYear->id)->update(['is_active' => false]);
        }

        if (isset($validated['jhs_matatag_grades'])) {
            $validated['jhs_matatag_grades'] = array_values(array_unique(array_map('intval', $validated['jhs_matatag_grades'])));
        }

        $schoolYear->update($validated);

        return response()->json([
            'success' => true,
            'message' => "Curriculum configuration for SY {$schoolYear->name} updated.",
            'data' => $schoolYear->fresh(),
        ]);
    }
}

