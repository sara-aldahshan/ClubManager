<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * UC-01 Log In (FR-01, FR-02, NFR-16, NFR-17, NFR-18).
 */
class AuthController extends Controller
{
    private const GENERIC_ERROR = 'Invalid email or password.';

    public function login(Request $request): JsonResponse
    {
        // Step 4 / A1: both fields required and the email well-formed.
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
        ], [
            'email.required' => 'Enter your email address.',
            'email.email' => 'Enter a valid email address, for example name@club.com.',
            'password.required' => 'Enter your password.',
        ]);

        $user = User::where('email', $data['email'])->first();

        // E2: account is locked after 5 failed attempts in a row.
        if ($user !== null && $user->isLocked()) {
            return $this->lockedResponse($user);
        }

        // E1: credentials do not match. Count the failed attempt.
        if ($user === null || ! Hash::check($data['password'], $user->password)) {
            if ($user !== null) {
                $user->failed_login_attempts += 1;

                if ($user->failed_login_attempts >= config('clubmanager.max_failed_logins')) {
                    $user->failed_login_attempts = 0;
                    $user->locked_until = now()->addMinutes(config('clubmanager.lockout_minutes'));
                    $user->save();

                    return $this->lockedResponse($user);
                }

                $user->save();
            }

            return $this->invalidResponse();
        }

        // E3: deactivated account gets the same generic message.
        if (! $user->is_active) {
            return $this->invalidResponse();
        }

        // Step 6-7: success. Reset the counter and start a session (token).
        $user->forceFill(['failed_login_attempts' => 0, 'locked_until' => null])->save();
        $token = $user->createToken('clubmanager-spa')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->presentUser($user),
        ]);
    }

    /** FR-02: sign out ends the session; the token no longer works. */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'You have been signed out.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->presentUser($request->user())]);
    }

    private function presentUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'modules' => $user->isAdmin() ? config('clubmanager.staff_modules') : ($user->modules ?? []),
            'teams' => $user->teams()->get(['teams.id', 'teams.name', 'teams.category'])
                ->map(fn ($t) => ['id' => $t->id, 'name' => $t->name, 'category' => $t->category])
                ->values(),
        ];
    }

    private function invalidResponse(): JsonResponse
    {
        return response()->json([
            'message' => self::GENERIC_ERROR,
            'errors' => ['email' => [self::GENERIC_ERROR]],
        ], 422);
    }

    private function lockedResponse(User $user): JsonResponse
    {
        $minutes = max(1, (int) ceil(now()->diffInSeconds($user->locked_until, true) / 60));

        return response()->json([
            'message' => "This account is locked after too many failed sign-in attempts. Try again in {$minutes} minute(s).",
        ], 423);
    }
}
