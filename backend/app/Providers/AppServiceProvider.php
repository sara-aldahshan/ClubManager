<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // NFR-18: a sign-in token stops working after 30 minutes without activity,
        // and a deactivated account's tokens stop working at once (FR-03).
        Sanctum::authenticateAccessTokensUsing(function ($accessToken, bool $isValid) {
            if (! $isValid) {
                return false;
            }

            $lastActivity = $accessToken->last_used_at ?? $accessToken->created_at;
            $idleMinutes = config('clubmanager.session_idle_minutes', 30);

            if ($lastActivity !== null && $lastActivity->lt(now()->subMinutes($idleMinutes))) {
                $accessToken->delete();

                return false;
            }

            return (bool) ($accessToken->tokenable?->is_active);
        });
    }
}
