<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function show(Request $request): CartResource
    {
        $cart = $request->user()->cart()
            ->with(['coupon', 'items.product.category', 'items.product.images'])
            ->first();

        if (! $cart) {
            $cart = new Cart(['user_id' => $request->user()->id]);
            $cart->setRelation('items', collect());
            $cart->setRelation('coupon', null);
        } else {
            $cart->discardInvalidCoupon();
        }

        return new CartResource($cart);
    }

    public function destroy(Request $request): JsonResponse
    {
        $request->user()->cart?->delete();

        return response()->json(['message' => 'Carrinho esvaziado.']);
    }
}
