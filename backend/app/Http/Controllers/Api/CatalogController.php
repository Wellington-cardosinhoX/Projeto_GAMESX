<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function show(Product $product): ProductResource
    {
        abort_unless($product->status === 'ativo', 404);

        return new ProductResource($product->load([
            'category', 'images',
            'relatedProducts' => fn ($query) => $query->where('status', 'ativo')->with(['category', 'images']),
        ]));
    }

    public function popular()
    {
        return ProductResource::collection(Product::query()->where('status', 'ativo')
            ->with(['category', 'images'])
            ->withSum(['orderItems as recent_sales_count' => function ($query) {
                $query->whereHas('order', function ($order) {
                    $order->whereIn('status', ['pago', 'enviado'])
                        ->where('created_at', '>=', now()->subDays(30));
                });
            }], 'quantity')
            ->orderByDesc('recent_sales_count')->orderByDesc('id')->limit(12)->get());
    }

    public function categories()
    {
        return Category::query()->select(['id', 'name', 'slug', 'image'])
            ->withCount(['products' => fn ($query) => $query->where('status', 'ativo')])
            ->orderBy('name')->get()
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'imageUrl' => $category->image ? asset('storage/'.$category->image) : null,
                'products_count' => $category->products_count,
            ]);
    }

    public function products(Request $request)
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:255', 'exists:categories,slug'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return ProductResource::collection(Product::query()->where('status', 'ativo')
            ->with(['category', 'images'])
            ->when($filters['category'] ?? null, function ($query, $slug) {
                $query->whereHas('category', fn ($category) => $category->where('slug', $slug));
            })->orderByDesc('id')->paginate(12));
    }
}
