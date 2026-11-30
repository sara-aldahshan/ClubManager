<?php

namespace Database\Factories;

use App\Models\Sport;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Team> */
class TeamFactory extends Factory
{
    protected $model = Team::class;

    public function definition(): array
    {
        return [
            'sport_id' => Sport::factory(),
            'name' => 'Team '.fake()->unique()->numberBetween(1, 99999),
            'category' => 'Senior',
            'is_active' => true,
        ];
    }
}
