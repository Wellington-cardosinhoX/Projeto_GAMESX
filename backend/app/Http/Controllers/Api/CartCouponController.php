<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CartResource;
use App\Models\Coupon;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CartCouponController extends Controller
{
    public function store(Request $request): CartResource
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
        ], [
            'code.required' => 'Digite um código de cupom.',
        ]);

        $cart = $request->user()->cart()
            ->with(['coupon', 'items.product.category', 'items.product.images'])
            ->firstOrFail();

        if ($cart->items->isEmpty()) {
            throw ValidationException::withMessages(['code' => 'Adicione um jogo antes de aplicar um cupom.']);
        }

        $coupon = Coupon::where('code', Str::upper(trim($validated['code'])))->first();

        if (! $coupon || ! $coupon->isAvailableFor($cart->subtotal())) {
            throw ValidationException::withMessages([
                'code' => 'Cupom inválido, expirado ou indisponível para este valor.',
            ]);
        }

        $cart->coupon()->associate($coupon);
        $cart->save();

        return new CartResource($cart->load('coupon'));
    }

    public function destroy(Request $request): CartResource
    {
        $cart = $request->user()->cart()
            ->with(['coupon', 'items.product.category', 'items.product.images'])
            ->firstOrFail();
        $cart->coupon()->dissociate();
        $cart->save();

        return new CartResource($cart);
    }
}
