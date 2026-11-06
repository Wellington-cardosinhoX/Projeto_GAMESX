<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Coupon;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CheckoutController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $order = DB::transaction(function () use ($request) {
            $cart = $request->user()->cart()->lockForUpdate()->first();

            if (! $cart) {
                throw ValidationException::withMessages(['cart' => 'Seu carrinho está vazio.']);
            }

            $cartItems = $cart->items()->lockForUpdate()->get();

            if ($cartItems->isEmpty()) {
                throw ValidationException::withMessages(['cart' => 'Seu carrinho está vazio.']);
            }

            $products = Product::query()
                ->whereKey($cartItems->pluck('product_id'))
                ->where('status', 'ativo')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($products->count() !== $cartItems->count()) {
                throw ValidationException::withMessages([
                    'cart' => 'Um ou mais jogos do carrinho não estão mais disponíveis.',
                ]);
            }

            $subtotal = round((float) $cartItems->sum(
                fn ($item): float => $products[$item->product_id]->price
            ), 2);
            $discount = 0;

            if ($cart->coupon_id) {
                $coupon = Coupon::whereKey($cart->coupon_id)->lockForUpdate()->first();

                if (! $coupon || ! $coupon->isAvailableFor($subtotal)) {
                    throw ValidationException::withMessages([
                        'coupon' => 'O cupom aplicado não está mais disponível.',
                    ]);
                }

                $discount = $coupon->discountFor($subtotal);
            }

            $order = $request->user()->orders()->create([
                'total' => round(max(0, $subtotal - $discount), 2),
                'status' => 'pago',
            ]);

            foreach ($cartItems as $item) {
                $order->items()->create([
                    'product_id' => $item->product_id,
                    'unit_price' => $products[$item->product_id]->price,
                    'quantity' => 1,
                ]);
            }

            $cart->delete();

            return $order->load(['items.product.images']);
        });

        return (new OrderResource($order))
            ->additional(['message' => 'Compra concluída com sucesso.'])
            ->response()
            ->setStatusCode(201);
    }
}
