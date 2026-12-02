<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AdminSettingsController extends Controller
{
    /**
     * Public endpoint for login pages to read maintenance toggles and dynamic announcement.
     */
    public function portalStatus(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => SystemSetting::getPortalStatus(),
        ]);
    }

    /**
     * Super Admin only: retrieve portal settings and list of sub-admin accounts.
     */
    public function index(): JsonResponse
    {
        $subAdmins = User::where('role', 'admin')
            ->where('admin_tier', 'sub_admin')
            ->orderByDesc('created_at')
            ->get(['id', 'name', 'email', 'role', 'admin_tier', 'account_status', 'created_at']);

        return response()->json([
            'success' => true,
            'data' => [
                'settings' => SystemSetting::getPortalStatus(),
                'sub_admins' => $subAdmins,
            ],
        ]);
    }

    /**
     * Super Admin only: update portal maintenance switches and dynamic login notice.
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'teacher_maintenance' => ['required', 'boolean'],
            'student_maintenance' => ['required', 'boolean'],
            'login_notice' => ['nullable', 'string', 'max:500'],
        ]);

        SystemSetting::setValue('teacher_maintenance', (bool) $validated['teacher_maintenance']);
        SystemSetting::setValue('student_maintenance', (bool) $validated['student_maintenance']);
        SystemSetting::setValue('login_notice', trim((string) ($validated['login_notice'] ?? '')));

        return response()->json([
            'success' => true,
            'message' => 'Portal settings updated successfully.',
            'data' => SystemSetting::getPortalStatus(),
        ]);
    }

    /**
     * Super Admin only: create a Sub-Admin account (Enrollment Assistant).
     */
    public function storeSubAdmin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6', 'max:100'],
        ]);

        $subAdmin = User::create([
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'password' => Hash::make($validated['password']),
            'role' => 'admin',
            'admin_tier' => 'sub_admin',
            'must_change_password' => false,
            'account_status' => 'active',
        ]);

        return response()->json([
            'success' => true,
            'message' => "Sub-admin account for {$subAdmin->name} created successfully.",
            'data' => $subAdmin,
        ], 201);
    }

    /**
     * Super Admin only: activate or suspend a Sub-Admin account.
     */
    public function updateSubAdminStatus(Request $request, User $user): JsonResponse
    {
        if (!$user->isSubAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Only sub-admin accounts can be modified here.',
            ], 422);
        }

        $validated = $request->validate([
            'account_status' => ['required', 'string', 'in:active,suspended'],
        ]);

        $user->account_status = $validated['account_status'];
        $user->save();

        return response()->json([
            'success' => true,
            'message' => "Sub-admin {$user->name} is now {$validated['account_status']}.",
            'data' => $user,
        ]);
    }

    /**
     * Super Admin only: permanently delete a Sub-Admin account.
     */
    public function deleteSubAdmin(User $user): JsonResponse
    {
        $actor = Auth::user();
        if (!$user->isSubAdmin() || ($actor && (int) $actor->id === (int) $user->id)) {
            return response()->json([
                'success' => false,
                'message' => 'Only sub-admin accounts can be deleted here.',
            ], 422);
        }

        $name = $user->name;
        $user->delete();

        return response()->json([
            'success' => true,
            'message' => "Sub-admin account for {$name} has been removed.",
        ]);
    }
}

