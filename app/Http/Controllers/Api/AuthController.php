<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Private Administrator Portal Login Endpoint.
     */
    public function adminLogin(Request $request): JsonResponse
    {
        return $this->authenticateForRole($request, 'admin');
    }

    /**
     * Private Teacher Portal Login Endpoint.
     */
    public function teacherLogin(Request $request): JsonResponse
    {
        return $this->authenticateForRole($request, 'teacher');
    }

    /**
     * Private Student Portal Login Endpoint.
     */
    public function studentLogin(Request $request): JsonResponse
    {
        return $this->authenticateForRole($request, 'student');
    }

    /**
     * Legacy shared login endpoint — strictly requires expected_role to prevent cross-portal probing.
     */
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'expected_role' => ['required', 'string', 'in:admin,teacher,student'],
        ]);

        return $this->authenticateForRole($request, $request->input('expected_role'));
    }

    /**
     * Core role-isolated authentication helper.
     */
    private function authenticateForRole(Request $request, string $requiredRole): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        // 1. Verify Credentials
        if (!$user || !Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'success' => false,
                'status' => 'error',
                'message' => 'The provided email or password does not match our records.',
            ], 422);
        }

        // 2. Enforce Strict Portal Role Isolation
        if ($user->role !== $requiredRole) {
            return response()->json([
                'success' => false,
                'status' => 'role_mismatch',
                'message' => sprintf(
                    'Access Denied. This login gateway is restricted to %s accounts only.',
                    ucfirst($requiredRole)
                ),
            ], 403);
        }

        // 2.5. Portal Maintenance Mode Check (Blocks Teacher/Student logins when enabled; Admin always allowed)
        if ($requiredRole === 'teacher' && SystemSetting::getBool('teacher_maintenance', false)) {
            $notice = trim((string) SystemSetting::getValue('login_notice', ''));
            return response()->json([
                'success' => false,
                'status' => 'maintenance',
                'message' => $notice !== ''
                    ? $notice
                    : 'The Teacher Portal is currently under scheduled maintenance. Please try again later.',
            ], 403);
        }

        if ($requiredRole === 'student' && SystemSetting::getBool('student_maintenance', false)) {
            $notice = trim((string) SystemSetting::getValue('login_notice', ''));
            return response()->json([
                'success' => false,
                'status' => 'maintenance',
                'message' => $notice !== ''
                    ? $notice
                    : 'The Student Portal is currently under scheduled maintenance. Please try again later.',
            ], 403);
        }

        // 3. Account Status Check (Active vs Pending / Suspended / Rejected)
        if ($user->account_status === 'suspended') {
            return response()->json([
                'success' => false,
                'status' => 'account_suspended',
                'message' => 'This account has been suspended by the school administrator. Please contact the school administration office.',
            ], 403);
        }

        if ($user->account_status === 'pending_verification') {
            return response()->json([
                'success' => false,
                'status' => 'pending_verification',
                'message' => 'Your student account is pending documentation verification by the school administrator.',
            ], 403);
        }

        if ($user->account_status === 'rejected') {
            return response()->json([
                'success' => false,
                'status' => 'documentation_rejected',
                'message' => 'Your student supporting documentation was rejected. Please coordinate with the school administrator with valid supporting documents (e.g., COR, School ID).',
            ], 403);
        }

        // 4. Establish Authenticated Session
        Auth::login($user);
        $request->session()->regenerate();

        // Load associated profile based on role
        if ($user->role === 'teacher') {
            $user->load('teacher');
        } elseif ($user->role === 'student') {
            $user->load(['student.schoolClass']);
        }

        return response()->json([
            'success' => true,
            'status' => 'success',
            'message' => "Authentication successful. Welcome, {$user->name}!",
            'user' => $user,
            'must_change_password' => (bool) $user->must_change_password,
            'redirect_url' => "/{$user->role}/dashboard",
        ]);
    }

    /**
     * Change user password (specifically required for first-time login of provisioned accounts).
     */
    public function changePassword(Request $request): JsonResponse
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated session.',
            ], 401);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'new_password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (!Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'The provided current temporary password does not match.',
                'errors' => [
                    'current_password' => ['The current temporary password is incorrect.']
                ]
            ], 422);
        }

        if (Hash::check($validated['new_password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Your new permanent password must be different from your temporary password.',
                'errors' => [
                    'new_password' => ['The new permanent password cannot be identical to the temporary password.']
                ]
            ], 422);
        }

        $user->password = Hash::make($validated['new_password']);
        $user->must_change_password = false;
        $user->save();

        if ($user->role === 'student') {
            $user->load(['student.schoolClass']);
        }

        return response()->json([
            'success' => true,
            'status' => 'success',
            'message' => 'Permanent password successfully established! You can now proceed to your class timetable.',
            'user' => $user,
        ]);
    }

    /**
     * Get current authenticated user session.
     */
    public function me(Request $request): JsonResponse
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'status' => 'unauthenticated',
                'message' => 'No active authenticated session found.',
                'user' => null,
            ], 401);
        }

        if ($user->role === 'teacher') {
            $user->load('teacher');
        } elseif ($user->role === 'student') {
            $user->load(['student.schoolClass']);
        }

        return response()->json([
            'success' => true,
            'status' => 'success',
            'user' => $user,
        ]);
    }

    /**
     * Quick role switcher restricted strictly to authenticated Admin sessions.
     */
    public function switchDemoUser(Request $request): JsonResponse
    {
        $currentUser = Auth::user();
        if (!$currentUser || $currentUser->role !== 'admin') {
            return response()->json([
                'success' => false,
                'status' => 'forbidden',
                'message' => 'Access Denied. Only an authenticated Administrator can switch portal sessions.',
            ], 403);
        }

        $role = $request->input('role', 'admin');
        
        $user = User::where('role', $role)->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'status' => 'not_found',
                'message' => "No demo user found for role: {$role}",
            ], 404);
        }

        Auth::login($user);
        $request->session()->regenerate();

        if ($user->role === 'teacher') {
            $user->load('teacher');
        } elseif ($user->role === 'student') {
            $user->load(['student.schoolClass']);
        }

        return response()->json([
            'success' => true,
            'status' => 'success',
            'message' => "Switched to demo {$role} account ({$user->name}).",
            'user' => $user,
            'redirect_url' => "/{$user->role}/dashboard",
        ]);
    }

    /**
     * Log out current session.
     */
    public function logout(Request $request): JsonResponse
    {
        $role = Auth::user()?->role ?? 'admin';

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'success' => true,
            'status' => 'success',
            'message' => 'Logged out successfully.',
            'redirect_portal' => "/{$role}/login",
        ]);
    }
}
