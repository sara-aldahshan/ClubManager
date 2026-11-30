<?php

namespace Database\Factories;

use App\Models\Sport;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Sport> */
class SportFactory extends Factory
{
    protected $model = Sport::class;

    public function definition(): array
    {
        return [
            'name' => ucfirst(fake()->unique()->word()).' Ball',
            'is_active' => true,
        ];
    }
}
