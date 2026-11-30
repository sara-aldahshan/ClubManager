<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Player;
use App\Models\Sport;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** UC-07 Register and Manage Players: FR-16 to FR-20, FR-06, NFR-21. */
class PlayerTest extends TestCase
{
    use RefreshDatabase;

    private Sport $football;
    private Sport $basketball;
    private Team $u17;
    private Team $senior;
    private Team $bball;

    protected function setUp(): void
    {
        parent::setUp();
        $this->football = Sport::factory()->create(['name' => 'Football']);
        $this->basketball = Sport::factory()->create(['name' => 'Basketball']);
        $this->u17 = Team::factory()->create(['sport_id' => $this->football->id, 'name' => 'U17']);
        $this->senior = Team::factory()->create(['sport_id' => $this->football->id, 'name' => 'Senior']);
        $this->bball = Team::factory()->create(['sport_id' => $this->basketball->id, 'name' => 'BB U19']);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'full_name' => 'Youssef Hassan',
            'player_code' => 'FB-001',
            'date_of_birth' => '2009-03-14',
            'sport_id' => $this->football->id,
            'team_id' => $this->u17->id,
            'position' => 'Goalkeeper',
            'availability_status' => 'Available',
        ], $overrides);
    }

    public function test_admin_registers_a_player(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson('/api/players', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.player_code', 'FB-001')
            ->assertJsonPath('data.team.id', $this->u17->id);

        $player = Player::firstWhere('player_code', 'FB-001');
        $this->assertSame($admin->id, $player->created_by);
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => 'player', 'auditable_id' => $player->id, 'action' => 'created', 'user_id' => $admin->id,
        ]);
    }

    public function test_position_is_optional_but_other_fields_are_required(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/players', $this->payload(['position' => null]))->assertCreated();
        $this->postJson('/api/players', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['full_name', 'player_code', 'date_of_birth', 'sport_id', 'team_id', 'availability_status'])
            ->assertJsonMissingValidationErrors(['position']);
    }

    public function test_duplicate_player_id_is_rejected(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        Player::factory()->forTeam($this->u17)->create(['player_code' => 'FB-001']);

        $this->postJson('/api/players', $this->payload(['player_code' => 'fb-001']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['player_code']);
        $this->assertSame(1, Player::count());
    }

    public function test_date_of_birth_cannot_be_in_the_future(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/players', $this->payload(['date_of_birth' => now()->addDay()->toDateString()]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['date_of_birth']);
        $this->assertSame(0, Player::count());
    }

    public function test_team_must_belong_to_the_selected_sport(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/players', $this->payload(['team_id' => $this->bball->id]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['team_id']);
        $this->assertSame(0, Player::count());
    }

    public function test_edit_records_user_and_changes(): void
    {
        $staff = User::factory()->staff(['players'])->create();
        Sanctum::actingAs($staff);
        $player = Player::factory()->forTeam($this->u17)->create(['player_code' => 'FB-009', 'position' => 'Defender']);

        $this->putJson("/api/players/{$player->id}", $this->payload([
            'player_code' => 'FB-009', 'full_name' => $player->full_name, 'date_of_birth' => $player->date_of_birth,
            'position' => 'Midfielder',
        ]))->assertOk()->assertJsonPath('data.position', 'Midfielder');

        $this->assertSame($staff->id, $player->fresh()->updated_by);
        $log = AuditLog::where('auditable_id', $player->id)->where('action', 'updated')->firstOrFail();
        $this->assertSame('Defender', $log->changes['position']['from']);
        $this->assertSame('Midfielder', $log->changes['position']['to']);
    }

    public function test_transfer_within_the_same_sport(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $player = Player::factory()->forTeam($this->u17)->create();

        $this->postJson("/api/players/{$player->id}/transfer", ['team_id' => $this->senior->id])
            ->assertOk()
            ->assertJsonPath('data.team.id', $this->senior->id);
        $this->assertDatabaseHas('audit_logs', ['auditable_id' => $player->id, 'action' => 'transferred']);
    }

    public function test_transfer_to_a_different_sport_is_rejected(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $player = Player::factory()->forTeam($this->u17)->create();

        $this->postJson("/api/players/{$player->id}/transfer", ['team_id' => $this->bball->id])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['team_id']);
        $this->assertSame($this->u17->id, $player->fresh()->team_id);
    }

    public function test_archive_keeps_the_player_and_hides_them_from_the_default_list(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $player = Player::factory()->forTeam($this->u17)->create();

        $this->postJson("/api/players/{$player->id}/archive")->assertOk();
        $this->assertTrue($player->fresh()->is_archived);

        $this->getJson('/api/players')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/players?archived=only')->assertOk()->assertJsonCount(1, 'data');
        $this->postJson("/api/players/{$player->id}/transfer", ['team_id' => $this->senior->id])->assertStatus(422);
    }

    public function test_search_by_name_or_id_and_filters(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        Player::factory()->forTeam($this->u17)->create(['full_name' => 'Ahmed Mostafa', 'player_code' => 'FB-002']);
        Player::factory()->forTeam($this->u17)->create(['full_name' => 'Ali Samir', 'player_code' => 'FB-005', 'availability_status' => 'Injured']);
        Player::factory()->forTeam($this->bball)->create(['full_name' => 'Salma Ashraf', 'player_code' => 'BB-001']);

        $this->getJson('/api/players?q=ahmed')->assertJsonCount(1, 'data');
        $this->getJson('/api/players?q=FB-00')->assertJsonCount(2, 'data');
        $this->getJson('/api/players?sport_id='.$this->basketball->id)->assertJsonCount(1, 'data');
        $this->getJson('/api/players?availability_status=Injured')->assertJsonCount(1, 'data');
        $this->getJson('/api/players?q=nobody')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_coach_only_sees_players_of_assigned_teams(): void
    {
        $coach = User::factory()->coach()->create();
        $coach->teams()->attach($this->u17->id);
        $mine = Player::factory()->forTeam($this->u17)->create();
        $other = Player::factory()->forTeam($this->bball)->create();
        Sanctum::actingAs($coach);

        $this->getJson('/api/players')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $mine->id);
        $this->getJson("/api/players/{$mine->id}")->assertOk();
        $this->getJson("/api/players/{$other->id}")->assertStatus(403);
    }

    public function test_coach_and_staff_without_permission_cannot_register_players(): void
    {
        Sanctum::actingAs(User::factory()->coach()->create());
        $this->postJson('/api/players', $this->payload())->assertStatus(403);

        Sanctum::actingAs(User::factory()->staff(['matches'])->create());
        $this->postJson('/api/players', $this->payload())->assertStatus(403);
        $this->getJson('/api/players')->assertStatus(403);

        $this->assertSame(0, Player::count());
    }
}
