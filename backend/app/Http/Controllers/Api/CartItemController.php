<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CartItemController extends Controller
{
    public function store(Request $request): CartResource
    {
        $validated = $request->validate([
            'product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')->where(
                    fn ($query) => $query->where('status', 'ativo')->whereNull('deleted_at')
                ),
            ],
            'quantity' => ['prohibited'],
        ], [
            'product_id.exists' => 'Este jogo não está disponível para compra.',
            'quantity.prohibited' => 'Cada jogo digital pode ser adicionado apenas uma vez.',
        ]);

        $cart = $request->user()->cart()->firstOrCreate();
        $item = $cart->items()->firstOrCreate(
            ['product_id' => $validated['product_id']],
            ['quantity' => 1],
        );

        if ($item->quantity !== 1) {
            $item->update(['quantity' => 1]);
        }

        return new CartResource($this->loadCart($cart));
    }

    public function destroy(Request $request, int $cartItem): CartResource
    {
        $cart = $request->user()->cart()->firstOrFail();
        $cart->items()->findOrFail($cartItem)->delete();

        return new CartResource($this->loadCart($cart));
    }

    private function loadCart(Cart $cart): Cart
    {
        $cart->load(['coupon', 'items.product.category', 'items.product.images']);
        $cart->discardInvalidCoupon();

        return $cart;
    }
}
