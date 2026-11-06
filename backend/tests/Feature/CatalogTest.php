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
    }
}
