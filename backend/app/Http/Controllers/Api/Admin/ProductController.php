<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $products = Product::with(['category', 'images'])
            ->when($request->search, fn ($q, $s) =>
                $q->where('name', 'like', "%{$s}%")
                  ->orWhere('sku', 'like', "%{$s}%"))
            ->latest()
            ->paginate(10);

        return ProductResource::collection($products);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'        => 'required|string|max:150',
            'sku'         => 'required|string|max:30|unique:products,sku',
            'description' => 'nullable|string',
            'price'       => 'required|numeric|min:0',
            'status'      => 'required|in:ativo,inativo',
            'category_id' => 'required|exists:categories,id',
            'image'       => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        $product = Product::create(collect($data)->except('image')->all());

        if ($request->hasFile('image')) {
            $product->images()->create([
                'path'     => $request->file('image')->store('products', 'public'),
                'is_cover' => true,
                'position' => 0,
            ]);
        }

        return new ProductResource($product->load('category', 'images'));
    }


    public function show(Product $product)
    {
        return new ProductResource($product->load('category', 'images'));
    }


    public function update(Request $request, Product $product)
    {
        $data = $request->validate([
            'name'        => 'required|string|max:150',
            'sku'         => 'required|string|max:30|unique:products,sku,' . $product->id,
            'description' => 'nullable|string',
            'price'       => 'required|numeric|min:0',
            'status'      => 'required|in:ativo,inativo',
            'category_id' => 'required|exists:categories,id',
            'image'       => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        $product->update(collect($data)->except('image')->all());

        if ($request->hasFile('image')) {
            $old = $product->images()->where('is_cover', true)->first();

            if ($old) {
                Storage::disk('public')->delete($old->path);
                $old->delete();
            }

            $product->images()->create([
                'path'     => $request->file('image')->store('products', 'public'),
                'is_cover' => true,
                'position' => 0,
            ]);
        }

        return new ProductResource($product->load('category', 'images'));
    }

    public function destroy(Product $product)
    {
        $product->delete();   

        return response()->noContent();   
    }
}
