<?php

namespace Database\Factories;

use App\Models\Player;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Player> */
class PlayerFactory extends Factory
{
    protected $model = Player::class;

    public function definition(): array
    {
        return [
            'player_code' => 'P-'.fake()->unique()->numberBetween(10000, 99999),
            'full_name' => fake()->name(),
            'date_of_birth' => fake()->date('Y-m-d', '-15 years'),
            'team_id' => Team::factory(),
            'sport_id' => fn (array $attrs) => Team::find($attrs['team_id'])->sport_id,
            'position' => null,
            'availability_status' => 'Available',
            'is_archived' => false,
        ];
    }

    public function forTeam(Team $team): static
    {
        return $this->state(['team_id' => $team->id, 'sport_id' => $team->sport_id]);
    }
}
