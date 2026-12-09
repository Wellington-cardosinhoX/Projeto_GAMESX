<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Coupon;
use App\Models\Product;
use App\Services\FakePaymentGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CheckoutController extends Controller
{
    public function store(Request $request, FakePaymentGateway $paymentGateway): JsonResponse
    {
        $validated = $request->validate([
            'payment.method' => ['required', Rule::in(['credit', 'pix', 'boleto'])],
            'payment.card_last_four' => [
                Rule::requiredIf(fn (): bool => $request->input('payment.method') === 'credit'),
                'nullable',
                'digits:4',
            ],
        ], [
            'payment.method.required' => 'Escolha uma forma de pagamento.',
            'payment.method.in' => 'A forma de pagamento selecionada não é válida.',
            'payment.card_last_four.required' => 'Informe os quatro últimos dígitos do cartão.',
            'payment.card_last_four.digits' => 'Os dados do cartão são inválidos.',
        ]);

        $result = DB::transaction(function () use ($request, $validated, $paymentGateway): array {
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

            $payment = $paymentGateway->process(
                $validated['payment']['method'],
                $validated['payment']['card_last_four'] ?? null,
            );

            if ($payment['status'] === 'recusado') {
                throw ValidationException::withMessages([
                    'payment' => $payment['message'],
                ]);
            }

            $order = $request->user()->orders()->create([
                'total' => round(max(0, $subtotal - $discount), 2),
                'status' => $payment['status'] === 'aprovado' ? 'pago' : 'pendente',
                'payment_method' => $validated['payment']['method'],
                'payment_transaction_id' => $payment['transaction_id'],
            ]);

            foreach ($cartItems as $item) {
                $order->items()->create([
                    'product_id' => $item->product_id,
                    'unit_price' => $products[$item->product_id]->price,
                    'quantity' => 1,
                ]);
            }

            $cart->delete();

            return [
                'order' => $order->load(['items.product.images']),
                'payment' => $payment,
            ];
        });

        return (new OrderResource($result['order']))
            ->additional([
                'message' => $result['payment']['status'] === 'aprovado'
                    ? 'Compra concluída com sucesso.'
                    : 'Pedido criado e aguardando confirmação do pagamento.',
                'payment' => [
                    'status' => $result['payment']['status'],
                    'transactionId' => $result['payment']['transaction_id'],
                    'message' => $result['payment']['message'],
                ],
            ])
            ->response()
            ->setStatusCode(201);
    }
}
