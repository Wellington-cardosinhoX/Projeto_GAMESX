<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductImage extends Model
{
    protected $fillable = [
       'product_id',
       'path',
       'is_cover',
       'position'
    ];

    public function product(): BelongsTo {
        return $this->belongsTo(Product::class);
    }

    protected function casts(): array
    {
        return [
            'is_cover' => 'boolean',
            'position' => 'integer',
        ];
    }
}
