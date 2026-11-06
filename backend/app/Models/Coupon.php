<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    protected $fillable = [
        'code',
        'type',
        'value',
        'minimum_subtotal',
        'active',
        'expires_at',
    ];

    public function carts(): HasMany
    {
        return $this->hasMany(Cart::class);
    }

    public function isAvailableFor(float $subtotal): bool
    {
        return $this->active
            && (! $this->expires_at || $this->expires_at->isFuture())
            && $subtotal >= $this->minimum_subtotal;
    }

    public function discountFor(float $subtotal): float
    {
        if (! $this->isAvailableFor($subtotal)) {
            return 0;
        }

        $discount = $this->type === 'percentage'
            ? $subtotal * min($this->value, 100) / 100
            : min($this->value, $subtotal);

        return round((float) $discount, 2);
    }

    protected function casts(): array
    {
        return [
            'value' => 'float',
            'minimum_subtotal' => 'float',
            'active' => 'boolean',
            'expires_at' => 'datetime',
        ];
    }
}
