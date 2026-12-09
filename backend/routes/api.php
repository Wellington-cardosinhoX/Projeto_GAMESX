<?php

use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\ProfileController as AdminProfileController;
use App\Http\Controllers\Api\Admin\ProductController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CartCouponController;
use App\Http\Controllers\Api\CartItemController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CheckoutController;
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
    Route::get('cart', [CartController::class, 'show']);
    Route::delete('cart', [CartController::class, 'destroy']);
    Route::post('cart/items', [CartItemController::class, 'store']);
    Route::delete('cart/items/{cartItem}', [CartItemController::class, 'destroy'])->whereNumber('cartItem');
    Route::post('cart/coupon', [CartCouponController::class, 'store']);
    Route::delete('cart/coupon', [CartCouponController::class, 'destroy']);
    Route::post('checkout', [CheckoutController::class, 'store']);
    Route::post('profile', [ProfileController::class, 'update']);
    Route::get('notifications', [ProfileController::class, 'notifications']);
    Route::patch('notifications/read', [ProfileController::class, 'readNotifications']);

    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::get('profile', [AdminProfileController::class, 'show']);
        Route::patch('profile', [AdminProfileController::class, 'update']);
        Route::put('profile/password', [AdminProfileController::class, 'updatePassword']);
        Route::apiResource('categories', CategoryController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('products', ProductController::class);
        Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
    });
});
