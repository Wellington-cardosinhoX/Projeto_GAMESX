<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'itemsCount' => $this->items->count(),
            'subtotal' => $this->subtotal(),
            'discount' => $this->discount(),
            'total' => $this->total(),
            'coupon' => $this->coupon ? [
                'code' => $this->coupon->code,
                'type' => $this->coupon->type,
                'value' => (float) $this->coupon->value,
            ] : null,
            'items' => $this->items->map(function ($item): array {
                $product = $item->product;
                $cover = $product?->images->firstWhere('is_cover', true)
                    ?? $product?->images->first();

                return [
                    'id' => $item->id,
                    'productId' => $product?->id,
                    'name' => $product?->name ?? 'Produto indisponível',
                    'category' => $product?->category?->name ?? 'Jogo',
                    'unitPrice' => (float) ($product?->price ?? 0),
                    'coverUrl' => $cover ? asset('storage/'.$cover->path) : null,
                    'available' => $product !== null
                        && $product->deleted_at === null
                        && $product->status === 'ativo',
                ];
            })->values(),
        ];
    }
}
