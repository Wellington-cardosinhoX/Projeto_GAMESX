<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $products = Product::with(['category', 'images', 'relatedProducts.category', 'relatedProducts.images'])
            ->when($request->search, fn ($q, $s) => $q->where('name', 'like', "%{$s}%")
                ->orWhere('sku', 'like', "%{$s}%"))
            ->latest()
            ->paginate(10);

        return ProductResource::collection($products);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:150',
            'sku' => 'required|string|max:30|unique:products,sku',
            'description' => 'nullable|string',
            'price' => 'required|numeric|min:0',
            'status' => 'required|in:ativo,inativo',
            'category_id' => 'required|exists:categories,id',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
            'gallery_images' => ['sometimes', 'array', 'list', 'max:8'],
            'gallery_images.*' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'related_product_ids' => ['sometimes', 'nullable', 'array', 'list', 'max:6'],
            'related_product_ids.*' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')->whereNull('deleted_at')],
        ]);

        $product = $this->saveProduct(new Product, $data, $request);

        return new ProductResource($product->load('category', 'images', 'relatedProducts.category', 'relatedProducts.images'));
    }

    public function show(Product $product)
    {
        return new ProductResource($product->load('category', 'images', 'relatedProducts.category', 'relatedProducts.images'));
    }

    public function update(Request $request, Product $product)
    {
        $data = $request->validate([
            'name' => 'required|string|max:150',
            'sku' => 'required|string|max:30|unique:products,sku,'.$product->id,
            'description' => 'nullable|string',
            'price' => 'required|numeric|min:0',
            'status' => 'required|in:ativo,inativo',
            'category_id' => 'required|exists:categories,id',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
            'gallery_images' => ['sometimes', 'array', 'list', 'max:8'],
            'gallery_images.*' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'removed_image_ids' => ['sometimes', 'array', 'list', 'max:8'],
            'removed_image_ids.*' => ['required', 'integer', 'distinct', Rule::exists('product_images', 'id')->where('product_id', $product->id)->where('is_cover', false)],
            'related_product_ids' => ['sometimes', 'nullable', 'array', 'list', 'max:6'],
            'related_product_ids.*' => ['required', 'integer', 'distinct', Rule::notIn([$product->id]), Rule::exists('products', 'id')->whereNull('deleted_at')],
        ]);

        $product = $this->saveProduct($product, $data, $request);

        return new ProductResource($product->load('category', 'images', 'relatedProducts.category', 'relatedProducts.images'));
    }

    private function syncRelatedProducts(Product $product, array $data): void
    {
        if (array_key_exists('related_product_ids', $data)) {
            $relations = [];
            foreach ($data['related_product_ids'] ?? [] as $position => $id) {
                $relations[$id] = ['position' => $position];
            }
            $product->relatedProducts()->sync($relations);
        }
    }

    private function saveProduct(Product $product, array $data, Request $request): Product
    {
        $gallery = $request->file('gallery_images', []);
        $cover = $request->file('image');
        $uploadSize = collect($gallery)->sum(fn ($file) => $file->getSize()) + ($cover?->getSize() ?? 0);
        if ($uploadSize > 10 * 1024 * 1024) {
            throw ValidationException::withMessages(['gallery_images' => 'Envie até 10 MB por vez, incluindo a capa.']);
        }

        $newPaths = [];
        $oldPaths = [];
        try {
            $product = DB::transaction(function () use ($product, $data, $gallery, $cover, &$newPaths, &$oldPaths) {
                if ($product->exists) {
                    $product = Product::query()->lockForUpdate()->findOrFail($product->id);
                }
                $removedIds = $data['removed_image_ids'] ?? [];
                $remaining = $product->exists
                    ? $product->images()->where('is_cover', false)->whereNotIn('id', $removedIds)->count()
                    : 0;
                if ($remaining + count($gallery) > 8) {
                    throw ValidationException::withMessages(['gallery_images' => 'Cada jogo pode ter até 8 imagens extras. Remova uma imagem antes de adicionar outra.']);
                }

                $product->fill(collect($data)->except(['image', 'gallery_images', 'removed_image_ids', 'related_product_ids'])->all())->save();
                $this->syncRelatedProducts($product, $data);

                $removed = $product->images()->where('is_cover', false)->whereIn('id', $removedIds)->get();
                foreach ($removed as $image) {
                    $oldPaths[] = $image->path;
                    $image->delete();
                }

                if ($cover) {
                    foreach ($product->images()->where('is_cover', true)->get() as $image) {
                        $oldPaths[] = $image->path;
                        $image->delete();
                    }
                    $path = $cover->store('products', 'public');
                    if (! $path) {
                        throw new \RuntimeException('Não foi possível armazenar a capa.');
                    }
                    $newPaths[] = $path;
                    $product->images()->create(['path' => $path, 'is_cover' => true, 'position' => 0]);
                }

                $position = (int) $product->images()->max('position');
                foreach ($gallery as $file) {
                    $path = $file->store('products', 'public');
                    if (! $path) {
                        throw new \RuntimeException('Não foi possível armazenar a imagem.');
                    }
                    $newPaths[] = $path;
                    $product->images()->create(['path' => $path, 'is_cover' => false, 'position' => ++$position]);
                }

                return $product;
            });
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($newPaths);
            throw $exception;
        }
        Storage::disk('public')->delete($oldPaths);

        return $product;
    }

    public function destroy(Product $product)
    {
        $product->delete();

        return response()->noContent();
    }
}
