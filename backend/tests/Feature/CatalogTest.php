<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_view_game_details_and_ordered_images(): void
    {
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $game = Product::create(['name' => 'Jogo', 'sku' => 'DETAIL1', 'description' => "Primeira linha\nSegunda linha", 'price' => 49.9, 'status' => 'ativo', 'category_id' => $category->id]);
        $game->images()->create(['path' => 'games/second.jpg', 'position' => 2, 'is_cover' => false]);
        $game->images()->create(['path' => 'games/cover.jpg', 'position' => 1, 'is_cover' => true]);

        $this->getJson('/api/products/'.$game->id)->assertOk()
            ->assertJsonPath('data.name', 'Jogo')
            ->assertJsonPath('data.description', "Primeira linha\nSegunda linha")
            ->assertJsonPath('data.price', 49.9)
            ->assertJsonPath('data.category', 'Aventura')
            ->assertJsonPath('data.coverUrl', url('storage/games/cover.jpg'))
            ->assertJsonCount(2, 'data.images')
            ->assertJsonPath('data.images.0.url', url('storage/games/cover.jpg'));
    }

    public function test_unavailable_and_missing_games_return_404(): void
    {
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $game = Product::create(['name' => 'Oculto', 'sku' => 'DETAIL2', 'price' => 50, 'status' => 'inativo', 'category_id' => $category->id]);
        $this->getJson('/api/products/'.$game->id)->assertNotFound();
        $game->update(['status' => 'ativo']);
        $game->delete();
        $this->getJson('/api/products/'.$game->id)->assertNotFound();
        $this->getJson('/api/products/999999')->assertNotFound();
        $this->getJson('/api/products/invalid')->assertNotFound();
    }

    public function test_game_without_images_or_description_can_be_viewed(): void
    {
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $game = Product::create(['name' => 'Jogo', 'sku' => 'DETAIL3', 'price' => 50, 'status' => 'ativo', 'category_id' => $category->id]);
        $this->getJson('/api/products/'.$game->id)->assertOk()
            ->assertJsonPath('data.coverUrl', null)->assertJsonPath('data.description', null)->assertJsonCount(0, 'data.images');
    }

    public function test_popular_games_use_recent_confirmed_orders_and_only_active_products(): void
    {
        $category = Category::create(['name' => 'Luta', 'slug' => 'luta']);
        $user = User::factory()->create();
        $popular = Product::create(['name' => 'Popular', 'sku' => 'P1', 'price' => 50, 'status' => 'ativo', 'category_id' => $category->id]);
        $newer = Product::create(['name' => 'Novo', 'sku' => 'P2', 'price' => 50, 'status' => 'ativo', 'category_id' => $category->id]);
        $hidden = Product::create(['name' => 'Oculto', 'sku' => 'P3', 'price' => 50, 'status' => 'inativo', 'category_id' => $category->id]);
        foreach (['pago', 'enviado', 'pendente', 'cancelado'] as $status) {
            $order = Order::create(['user_id' => $user->id, 'total' => 100, 'status' => $status]);
            $order->items()->create(['product_id' => $popular->id, 'unit_price' => 50]);
            $order->items()->create(['product_id' => $hidden->id, 'unit_price' => 50]);
        }
        $old = Order::create(['user_id' => $user->id, 'total' => 50, 'status' => 'pago']);
        $old->forceFill(['created_at' => now()->subDays(31)])->save();
        $old->items()->create(['product_id' => $newer->id, 'unit_price' => 50]);
        $this->getJson('/api/products/popular')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $popular->id)->assertJsonPath('data.0.recentSales', 2)
            ->assertJsonPath('data.1.id', $newer->id)->assertJsonPath('data.1.recentSales', 0);
    }

    public function test_guest_can_filter_active_products_and_counts_match(): void
    {
        $fight = Category::create(['name' => 'Luta', 'slug' => 'luta', 'image' => 'categories/luta.jpg']);
        $race = Category::create(['name' => 'Corrida', 'slug' => 'corrida']);
        $game = Product::create(['name' => 'Jogo de luta', 'sku' => 'F1', 'price' => 50, 'status' => 'ativo', 'category_id' => $fight->id]);
        Product::create(['name' => 'Oculto', 'sku' => 'F2', 'price' => 50, 'status' => 'inativo', 'category_id' => $fight->id]);
        $deleted = Product::create(['name' => 'Removido', 'sku' => 'F3', 'price' => 50, 'status' => 'ativo', 'category_id' => $fight->id]);
        $deleted->delete();
        Product::create(['name' => 'Corrida', 'sku' => 'R1', 'price' => 70, 'status' => 'ativo', 'category_id' => $race->id]);

        $this->getJson('/api/products?category=luta')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $game->id)->assertJsonPath('meta.total', 1);
        $this->getJson('/api/products')->assertOk()->assertJsonCount(2, 'data');
        $response = $this->getJson('/api/categories')->assertOk();
        $category = collect($response->json())->firstWhere('slug', 'luta');
        $this->assertSame(1, $category['products_count']);
        $this->assertSame(asset('storage/categories/luta.jpg'), $category['imageUrl']);
    }

    public function test_unknown_category_is_rejected_and_empty_category_is_supported(): void
    {
        Category::create(['name' => 'Vazia', 'slug' => 'vazia']);
        $this->getJson('/api/products?category=inexistente')->assertUnprocessable();
        $this->getJson('/api/products?category=vazia')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/products?page=-1')->assertUnprocessable();
        $this->getJson('/api/products?sort=aleatorio')->assertUnprocessable();
        $this->getJson('/api/products?max_price=-1')->assertUnprocessable();
    }

    public function test_guest_can_search_catalog_and_combine_price_filters(): void
    {
        $adventure = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $race = Category::create(['name' => 'Corrida', 'slug' => 'corrida']);
        $cheaper = Product::create(['name' => 'Quest Econômica', 'sku' => 'QUEST-1', 'price' => 40, 'status' => 'ativo', 'category_id' => $adventure->id]);
        $expensive = Product::create(['name' => 'Quest Deluxe', 'sku' => 'QUEST-2', 'price' => 90, 'status' => 'ativo', 'category_id' => $adventure->id]);
        Product::create(['name' => 'Quest Premium', 'sku' => 'QUEST-3', 'price' => 150, 'status' => 'ativo', 'category_id' => $adventure->id]);
        Product::create(['name' => 'Velocidade', 'sku' => 'RACE-1', 'price' => 30, 'status' => 'ativo', 'category_id' => $race->id]);

        $this->getJson('/api/products?search=quest&sort=menor-preco&max_price=100')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $cheaper->id)
            ->assertJsonPath('data.1.id', $expensive->id)
            ->assertJsonPath('meta.total', 2);
    }

    public function test_guest_can_sort_catalog_by_recent_sales(): void
    {
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        $user = User::factory()->create();
        $regular = Product::create(['name' => 'Regular', 'sku' => 'SALE-1', 'price' => 40, 'status' => 'ativo', 'category_id' => $category->id]);
        $bestSeller = Product::create(['name' => 'Mais vendido', 'sku' => 'SALE-2', 'price' => 80, 'status' => 'ativo', 'category_id' => $category->id]);
        $order = Order::create(['user_id' => $user->id, 'total' => 160, 'status' => 'pago']);
        $order->items()->create(['product_id' => $bestSeller->id, 'unit_price' => 80, 'quantity' => 2]);

        $this->getJson('/api/products?sort=mais-vendidos')
            ->assertOk()
            ->assertJsonPath('data.0.id', $bestSeller->id)
            ->assertJsonPath('data.0.recentSales', 2)
            ->assertJsonPath('data.1.id', $regular->id);
    }
}
