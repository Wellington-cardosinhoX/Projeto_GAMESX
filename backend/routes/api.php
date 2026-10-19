<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Models\Category;
use App\Http\Controllers\Api\Admin\ProductController;

Route::prefix('admin')->group(function() {
    Route::apiResource('products', ProductController::class);
});


Route::prefix('admin')->group(function () {
    Route::get('categories', fn () => Category::orderBy('name')->get(['id', 'name']));
    Route::apiResource('products', ProductController::class);
});