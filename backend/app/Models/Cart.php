<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cart extends Model
{
    protected $fillable = [
        'user_id',
        'coupon_id',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    public function subtotal(): float
    {
        return round((float) $this->items->sum(
            fn (CartItem $item): float => $item->product?->price ?? 0
        ), 2);
    }

    public function discount(): float
    {
        return $this->coupon?->discountFor($this->subtotal()) ?? 0;
    }

    public function total(): float
    {
        return round(max(0, $this->subtotal() - $this->discount()), 2);
    }

    public function discardInvalidCoupon(): void
    {
        if ($this->coupon && ! $this->coupon->isAvailableFor($this->subtotal())) {
            $this->coupon()->dissociate();
            $this->save();
            $this->setRelation('coupon', null);
        }
    }
}
