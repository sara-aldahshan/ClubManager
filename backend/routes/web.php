<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'app' => 'ClubManager API',
    'docs' => 'See README.md. All endpoints live under /api.',
]));
