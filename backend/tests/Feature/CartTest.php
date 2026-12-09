<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CartTest extends TestCase
{
    use RefreshDatabase;

    public function test_returns_401_when_guest_accesses_cart(): void
    {
        $this->getJson('/api/cart')->assertUnauthorized();
        $this->postJson('/api/cart/items', ['product_id' => 1])->assertUnauthorized();
        $this->postJson('/api/checkout')->assertUnauthorized();
    }

    public function test_customer_can_add_each_digital_game_once_and_remove_own_item(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $otherCustomer = User::factory()->create(['status' => 'ativo']);
        $product = $this->createProduct(75.5);
        Sanctum::actingAs($customer);

        $this->postJson('/api/cart/items', ['product_id' => $product->id])
            ->assertCreated()
            ->assertJsonPath('data.itemsCount', 1)
            ->assertJsonPath('data.total', 75.5);
        $response = $this->postJson('/api/cart/items', ['product_id' => $product->id]);
        $cartItemId = $response->json('data.items.0.id');
        $response->assertOk()
            ->assertJsonPath('data.itemsCount', 1)
            ->assertJsonPath('data.total', 75.5);
        $this->assertDatabaseCount('cart_items', 1);

        Sanctum::actingAs($otherCustomer);
        $this->deleteJson('/api/cart/items/'.$cartItemId)->assertNotFound();

        Sanctum::actingAs($customer);
        $this->deleteJson('/api/cart/items/'.$cartItemId)
            ->assertOk()
            ->assertJsonPath('data.itemsCount', 0);
    }

    public function test_checkout_recalculates_prices_applies_coupon_and_creates_order(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $product = $this->createProduct(80);
        Coupon::create([
            'code' => 'TESTE10',
            'type' => 'percentage',
            'value' => 10,
            'minimum_subtotal' => 50,
            'active' => true,
        ]);
        Sanctum::actingAs($customer);
        $this->postJson('/api/cart/items', ['product_id' => $product->id, 'quantity' => 2])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('quantity');
        $this->postJson('/api/cart/items', ['product_id' => $product->id])->assertCreated();
        $this->postJson('/api/cart/coupon', ['code' => 'teste10'])
            ->assertOk()
            ->assertJsonPath('data.discount', 8)
            ->assertJsonPath('data.total', 72);
        $product->update(['price' => 100]);

        $this->postJson('/api/checkout', $this->creditPayment())
            ->assertCreated()
            ->assertJsonPath('data.status', 'pago')
            ->assertJsonPath('data.total', 90)
            ->assertJsonPath('data.itemsCount', 1)
            ->assertJsonPath('data.items.0.unitPrice', 100)
            ->assertJsonPath('data.items.0.quantity', 1)
            ->assertJsonPath('data.payment.method', 'credit')
            ->assertJsonPath('payment.status', 'aprovado')
            ->assertJsonPath('payment.message', 'Pagamento aprovado com sucesso.');

        $this->assertDatabaseHas('orders', [
            'user_id' => $customer->id,
            'total' => 90,
            'status' => 'pago',
            'payment_method' => 'credit',
        ]);
        $this->assertDatabaseHas('order_items', ['product_id' => $product->id, 'unit_price' => 100, 'quantity' => 1]);
        $this->assertDatabaseMissing('carts', ['user_id' => $customer->id]);
    }

    public function test_checkout_keeps_cart_when_payment_is_declined(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $product = $this->createProduct(50);
        Sanctum::actingAs($customer);
        $this->postJson('/api/cart/items', ['product_id' => $product->id])->assertCreated();

        $this->postJson('/api/checkout', $this->creditPayment('0000'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('payment')
            ->assertJsonPath('errors.payment.0', 'Pagamento recusado pela simulação.');

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseHas('cart_items', ['product_id' => $product->id, 'quantity' => 1]);
    }

    public function test_checkout_creates_pending_order_for_payment_under_review(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $product = $this->createProduct(50);
        Sanctum::actingAs($customer);
        $this->postJson('/api/cart/items', ['product_id' => $product->id])->assertCreated();

        $this->postJson('/api/checkout', $this->creditPayment('1111'))
            ->assertCreated()
            ->assertJsonPath('data.status', 'pendente')
            ->assertJsonPath('payment.status', 'pendente');

        $this->assertDatabaseHas('orders', [
            'user_id' => $customer->id,
            'status' => 'pendente',
            'payment_method' => 'credit',
        ]);
        $this->assertDatabaseMissing('carts', ['user_id' => $customer->id]);
    }

    public function test_checkout_requires_a_payment_method(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        Sanctum::actingAs($customer);

        $this->postJson('/api/checkout')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('payment.method')
            ->assertJsonFragment([
                'payment.method' => ['Escolha uma forma de pagamento.'],
            ]);
    }

    public function test_checkout_rejects_unsupported_payment_method(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        Sanctum::actingAs($customer);

        $this->postJson('/api/checkout', ['payment' => ['method' => 'cash']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('payment.method')
            ->assertJsonFragment([
                'payment.method' => ['A forma de pagamento selecionada não é válida.'],
            ]);
    }

    public function test_checkout_rejects_unavailable_product_without_changing_cart(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $product = $this->createProduct(50);
        Sanctum::actingAs($customer);
        $this->postJson('/api/cart/items', ['product_id' => $product->id])->assertCreated();
        $product->update(['status' => 'inativo']);

        $this->postJson('/api/checkout', $this->creditPayment())
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cart');

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseHas('cart_items', ['product_id' => $product->id, 'quantity' => 1]);
    }

    private function createProduct(float $price): Product
    {
        $category = Category::create([
            'name' => 'Aventura',
            'slug' => 'aventura-'.fake()->unique()->numerify('###'),
        ]);

        return Product::create([
            'name' => 'Jogo de teste',
            'sku' => fake()->unique()->bothify('CART-####'),
            'price' => $price,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);
    }

    /**
     * @return array{payment: array{method: string, card_last_four: string}}
     */
    private function creditPayment(string $lastFour = '4242'): array
    {
        return [
            'payment' => [
                'method' => 'credit',
                'card_last_four' => $lastFour,
            ],
        ];
    }
}
