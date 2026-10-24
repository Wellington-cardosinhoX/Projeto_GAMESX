<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Models\Category;
use App\Http\Controllers\Api\Admin\ProductController;
use App\Http\Controllers\Api\AuthController;

Route::prefix('admin')->group(function() {
    Route::apiResource('products', ProductController::class);
});


Route::prefix('admin')->group(function () {
    Route::get('categories', fn () => Category::orderBy('name')->get(['id', 'name']));
    Route::apiResource('products', ProductController::class);
});

// routes/api.php
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);


Route::post('login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'me']);

    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::get('categories', fn () => Category::orderBy('name')->get(['id', 'name']));
        Route::apiResource('products', ProductController::class);
    });
});