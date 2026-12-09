<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $cover = $this->images->firstWhere('is_cover', true) ?? $this->images->first();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'sku' => $this->sku,
            'description' => $this->description,
            'price' => (float) $this->price,
            'status' => $this->status,
            'category' => $this->category?->name,
            'categoryId' => $this->category_id,
            'coverUrl' => $cover ? asset('storage/'.$cover->path) : null,
            'images' => $this->when($request->routeIs('catalog.products.show') || $request->is('api/admin/products*'), fn () => $this->images->sortBy(fn ($image) => $image->is_cover ? -1 : $image->position)->values()->map(fn ($image) => [
                'id' => $image->id,
                'url' => asset('storage/'.$image->path),
                'isCover' => $image->is_cover,
            ])),
            'recentSales' => $this->whenHas('recent_sales_count', fn () => (int) $this->recent_sales_count),
            'relatedProducts' => ProductResource::collection($this->whenLoaded('relatedProducts')),
        ];
    }
}
