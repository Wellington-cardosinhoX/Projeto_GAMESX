<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Category::orderBy('name')->get(['id', 'name']));
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge(['name' => is_string($request->input('name'))
            ? trim($request->input('name')) : $request->input('name')]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:60', 'unique:categories,name'],
        ]);

        $slug = Str::slug($data['name']);

        if ($slug === '' || strlen($slug) > 60 || Category::where('slug', $slug)->exists()) {
            throw ValidationException::withMessages([
                'name' => ['Escolha outro nome para a categoria; o identificador gerado é inválido ou já existe.'],
            ]);
        }

        $category = Category::create(['name' => $data['name'], 'slug' => $slug]);

        return response()->json($category->only(['id', 'name']), 201);
    }
}
