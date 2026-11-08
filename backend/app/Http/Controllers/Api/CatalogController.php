<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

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
            'search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', Rule::in(['recentes', 'mais-vendidos', 'menor-preco', 'maior-preco'])],
            'max_price' => ['nullable', 'numeric', 'min:0'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $search = trim($filters['search'] ?? '');
        $sort = $filters['sort'] ?? 'recentes';

        $products = Product::query()->where('status', 'ativo')
            ->with(['category', 'images'])
            ->when($filters['category'] ?? null, function ($query, $slug) {
                $query->whereHas('category', fn ($category) => $category->where('slug', $slug));
            })
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', '%'.$search.'%')
                        ->orWhere('sku', 'like', '%'.$search.'%')
                        ->orWhereHas('category', fn ($category) => $category->where('name', 'like', '%'.$search.'%'));
                });
            })
            ->when(
                array_key_exists('max_price', $filters),
                fn ($query) => $query->where('price', '<=', $filters['max_price']),
            );

        match ($sort) {
            'mais-vendidos' => $products
                ->withSum(['orderItems as recent_sales_count' => function ($query) {
                    $query->whereHas('order', function ($order) {
                        $order->whereIn('status', ['pago', 'enviado'])
                            ->where('created_at', '>=', now()->subDays(30));
                    });
                }], 'quantity')
                ->orderByDesc('recent_sales_count')
                ->orderByDesc('id'),
            'menor-preco' => $products->orderBy('price')->orderByDesc('id'),
            'maior-preco' => $products->orderByDesc('price')->orderByDesc('id'),
            default => $products->orderByDesc('id'),
        };

        return ProductResource::collection($products->paginate(12));
    }
}
