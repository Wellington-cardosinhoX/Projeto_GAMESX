<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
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
            'status' => $this->status,
            'total' => (float) $this->total,
            'payment' => [
                'method' => $this->payment_method,
                'transactionId' => $this->payment_transaction_id,
            ],
            'createdAt' => $this->created_at->toIso8601String(),
            'updatedAt' => $this->updated_at->toIso8601String(),
            'itemsCount' => (int) $this->items->sum('quantity'),
            'items' => $this->items->map(function ($item): array {
                $product = $item->product;
                $cover = $product?->images->firstWhere('is_cover', true)
                    ?? $product?->images->first();

                return [
                    'id' => $item->id,
                    'productId' => $product?->id,
                    'name' => $product?->name ?? 'Produto indisponível',
                    'unitPrice' => (float) $item->unit_price,
                    'quantity' => $item->quantity,
                    'lineTotal' => round((float) $item->unit_price * $item->quantity, 2),
                    'coverUrl' => $cover ? asset('storage/'.$cover->path) : null,
                ];
            })->values(),
        ];
    }
}
