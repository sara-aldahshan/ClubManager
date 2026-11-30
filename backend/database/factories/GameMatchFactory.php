<?php

namespace Database\Factories;

use App\Models\GameMatch;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<GameMatch> */
class GameMatchFactory extends Factory
{
    protected $model = GameMatch::class;

    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'sport_id' => fn (array $attrs) => Team::find($attrs['team_id'])->sport_id,
            'opponent_name' => fake()->city().' SC',
            'match_date' => now()->subDay()->toDateString(),
            'match_time' => '18:00:00',
            'venue' => null,
            'home_away' => 'home',
            'status' => 'Scheduled',
        ];
    }

    public function forTeam(Team $team): static
    {
        return $this->state(['team_id' => $team->id, 'sport_id' => $team->sport_id]);
    }
}
