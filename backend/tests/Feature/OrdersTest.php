<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrdersTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_list_orders(): void
    {
        $this->getJson('/api/orders')->assertUnauthorized();
    }

    public function test_customer_sees_only_own_orders_with_items_and_newest_first(): void
    {
        $customer = User::factory()->create(['status' => 'ativo']);
        $otherCustomer = User::factory()->create(['status' => 'ativo']);
        Sanctum::actingAs($customer);
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $product = Product::create([
            'name' => 'Jogo histórico',
            'sku' => 'ORDER-1',
            'price' => 79.9,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);
        $product->images()->create([
            'path' => 'products/order-cover.jpg',
            'is_cover' => true,
            'position' => 0,
        ]);
        $olderOrder = Order::create([
            'user_id' => $customer->id,
            'total' => 79.9,
            'status' => 'pago',
            'created_at' => now()->subDay(),
        ]);
        $olderOrder->items()->create(['product_id' => $product->id, 'unit_price' => 79.9]);
        $newerOrder = Order::create([
            'user_id' => $customer->id,
            'total' => 159.8,
            'status' => 'enviado',
        ]);
        $newerOrder->items()->create(['product_id' => $product->id, 'unit_price' => 79.9]);
        $otherOrder = Order::create([
            'user_id' => $otherCustomer->id,
            'total' => 999,
            'status' => 'pago',
        ]);
        $product->delete();

        $response = $this->getJson('/api/orders');

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $newerOrder->id)
            ->assertJsonPath('data.0.status', 'enviado')
            ->assertJsonPath('data.0.itemsCount', 1)
            ->assertJsonPath('data.0.items.0.name', 'Jogo histórico')
            ->assertJsonPath('data.0.items.0.unitPrice', 79.9)
            ->assertJsonPath('data.0.items.0.coverUrl', asset('storage/products/order-cover.jpg'))
            ->assertJsonPath('data.1.id', $olderOrder->id)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonMissing(['id' => $otherOrder->id]);
    }
}
