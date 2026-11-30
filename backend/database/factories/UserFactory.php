<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    protected $model = User::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => 'Password123',
            'role' => 'staff',
            'modules' => [],
            'is_active' => true,
        ];
    }

    public function admin(): static
    {
        return $this->state(['role' => 'admin', 'modules' => null]);
    }

    public function coach(): static
    {
        return $this->state(['role' => 'coach', 'modules' => null]);
    }

    public function staff(array $modules = ['players', 'teams', 'matches']): static
    {
        return $this->state(['role' => 'staff', 'modules' => $modules]);
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }
}
