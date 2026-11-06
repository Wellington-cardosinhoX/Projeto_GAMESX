<?php

use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\ProductController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Support\Facades\Route;

// routes/api.php
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);
Route::get('categories', [CatalogController::class, 'categories']);
Route::get('products', [CatalogController::class, 'products']);
Route::get('products/popular', [CatalogController::class, 'popular']);
Route::get('products/{product}', [CatalogController::class, 'show'])->whereNumber('product')->name('catalog.products.show');

Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'me']);
    Route::get('orders', [OrderController::class, 'index']);
    Route::post('profile', [ProfileController::class, 'update']);
    Route::get('notifications', [ProfileController::class, 'notifications']);
    Route::patch('notifications/read', [ProfileController::class, 'readNotifications']);

    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::apiResource('categories', CategoryController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('products', ProductController::class);
        Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
    });
});
