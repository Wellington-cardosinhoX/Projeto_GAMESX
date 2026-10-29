<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\ProductController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;

// routes/api.php
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);
Route::get('categories', [CatalogController::class, 'categories']);
Route::get('products', [CatalogController::class, 'products']);
Route::get('products/popular', [CatalogController::class, 'popular']);

Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'me']);

    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::apiResource('categories', CategoryController::class)->only(['index', 'store']);
        Route::apiResource('products', ProductController::class);
        Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
    });
});
