<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::query()->select(['id', 'name', 'image'])
            ->withCount('products')
            ->orderBy('name')
            ->get();

        return response()->json(
            $categories->map(fn (Category $category) => $this->categoryData($category))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge(['name' => is_string($request->input('name'))
            ? trim($request->input('name')) : $request->input('name')]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:60', 'unique:categories,name'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $slug = Str::slug($data['name']);

        if ($slug === '' || strlen($slug) > 60 || Category::where('slug', $slug)->exists()) {
            throw ValidationException::withMessages([
                'name' => ['Escolha outro nome para a categoria; o identificador gerado é inválido ou já existe.'],
            ]);
        }

        $path = null;
        try {
            if ($request->hasFile('image')) {
                $path = $request->file('image')->store('categories', 'public');
                if (! $path) {
                    throw new \RuntimeException('Não foi possível armazenar a imagem da categoria.');
                }
            }

            $category = Category::create(['name' => $data['name'], 'slug' => $slug, 'image' => $path]);
        } catch (Throwable $exception) {
            if ($path) {
                Storage::disk('public')->delete($path);
            }

            throw $exception;
        }

        return response()->json($this->categoryData($category), 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $request->merge(['name' => is_string($request->input('name'))
            ? trim($request->input('name')) : $request->input('name')]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:60', Rule::unique('categories', 'name')->ignore($category)],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $slug = Str::slug($data['name']);

        if ($slug === '' || strlen($slug) > 60 || Category::where('slug', $slug)->where('id', '!=', $category->id)->exists()) {
            throw ValidationException::withMessages([
                'name' => ['Escolha outro nome para a categoria; o identificador gerado é inválido ou já existe.'],
            ]);
        }

        $oldImage = $category->image;
        $newImage = null;

        try {
            if ($request->hasFile('image')) {
                $newImage = $request->file('image')->store('categories', 'public');
                if (! $newImage) {
                    throw new \RuntimeException('Não foi possível armazenar a imagem da categoria.');
                }
            }

            $category->update([
                'name' => $data['name'],
                'slug' => $slug,
                'image' => $newImage ?? $oldImage,
            ]);
        } catch (Throwable $exception) {
            if ($newImage) {
                Storage::disk('public')->delete($newImage);
            }

            throw $exception;
        }

        if ($newImage && $oldImage) {
            Storage::disk('public')->delete($oldImage);
        }

        $category->loadCount('products');

        return response()->json($this->categoryData($category));
    }

    public function destroy(Category $category): JsonResponse|Response
    {

        $totalProdutos = $category->products()->count();

        if ($totalProdutos > 0) {
            return response()->json([
                'message' => "Não é possível excluir esta categoria porque ela possui {$totalProdutos} ".($totalProdutos === 1 ? 'produto vinculado.' : 'produtos vinculados.'),
            ], 422);
        }

        $category->delete();

        return response()->noContent();
    }

    /**
     * @return array{id: int, name: string, imageUrl: string|null}
     */
    private function categoryData(Category $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'imageUrl' => $category->image ? asset('storage/'.$category->image) : null,
            'totalProdutos' => (int) $category->products_count,
        ];
    }
}
