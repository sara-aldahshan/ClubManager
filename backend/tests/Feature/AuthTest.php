<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** UC-01 Log In: FR-01, FR-02, FR-05, NFR-16, NFR-17, NFR-18. */
class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_sign_in_and_receives_a_token(): void
    {
        $user = User::factory()->coach()->create(['email' => 'coach@club.test']);

        $response = $this->postJson('/api/login', ['email' => 'coach@club.test', 'password' => 'Password123']);

        $response->assertOk()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'role', 'teams']])
            ->assertJsonPath('user.role', 'coach');
        $this->assertTrue(Hash::check('Password123', $user->fresh()->password));
        $this->assertNotSame('Password123', $user->fresh()->password, 'Password must be stored as a hash.');
    }

    public function test_both_fields_are_required(): void
    {
        $this->postJson('/api/login', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_wrong_password_returns_generic_message(): void
    {
        User::factory()->create(['email' => 'a@club.test']);

        $this->postJson('/api/login', ['email' => 'a@club.test', 'password' => 'wrong-pass1'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Invalid email or password.');
    }

    public function test_unknown_email_returns_the_same_generic_message(): void
    {
        $this->postJson('/api/login', ['email' => 'nobody@club.test', 'password' => 'whatever1'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Invalid email or password.');
    }

    public function test_deactivated_account_cannot_sign_in(): void
    {
        User::factory()->inactive()->create(['email' => 'old@club.test']);

        $this->postJson('/api/login', ['email' => 'old@club.test', 'password' => 'Password123'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Invalid email or password.');
    }

    public function test_account_locks_for_15_minutes_after_5_failed_attempts(): void
    {
        User::factory()->create(['email' => 'lock@club.test']);

        for ($i = 1; $i <= 4; $i++) {
            $this->postJson('/api/login', ['email' => 'lock@club.test', 'password' => 'bad-pass1'])->assertStatus(422);
        }
        $this->postJson('/api/login', ['email' => 'lock@club.test', 'password' => 'bad-pass1'])->assertStatus(423);

        // Even the right password is refused while locked.
        $this->postJson('/api/login', ['email' => 'lock@club.test', 'password' => 'Password123'])->assertStatus(423);

        $this->travel(16)->minutes();
        $this->postJson('/api/login', ['email' => 'lock@club.test', 'password' => 'Password123'])->assertOk();
    }

    public function test_successful_sign_in_resets_the_failure_counter(): void
    {
        $user = User::factory()->create(['email' => 'reset@club.test']);

        for ($i = 1; $i <= 4; $i++) {
            $this->postJson('/api/login', ['email' => 'reset@club.test', 'password' => 'bad-pass1']);
        }
        $this->postJson('/api/login', ['email' => 'reset@club.test', 'password' => 'Password123'])->assertOk();
        $this->assertSame(0, $user->fresh()->failed_login_attempts);
    }

    public function test_protected_endpoints_require_sign_in(): void
    {
        foreach (['/api/me', '/api/dashboard', '/api/players', '/api/teams', '/api/sports', '/api/matches'] as $url) {
            $this->getJson($url)->assertStatus(401);
        }
    }

    public function test_sign_out_ends_the_session(): void
    {
        $user = User::factory()->create(['email' => 'out@club.test']);
        $token = $this->postJson('/api/login', ['email' => 'out@club.test', 'password' => 'Password123'])->json('token');

        $this->withToken($token)->getJson('/api/me')->assertOk();
        $this->withToken($token)->postJson('/api/logout')->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/me')->assertStatus(401);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_session_expires_after_30_minutes_of_inactivity(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;

        $this->travel(20)->minutes();
        $this->withToken($token)->getJson('/api/me')->assertOk();

        // Activity 20 minutes in keeps it alive; 31 idle minutes after that it expires.
        $this->app['auth']->forgetGuards();
        $this->travel(31)->minutes();
        $this->withToken($token)->getJson('/api/me')->assertStatus(401);
    }
}
