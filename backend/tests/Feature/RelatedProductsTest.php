<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RelatedProductsTest extends TestCase
{
    use RefreshDatabase;

    private function game(string $sku, string $status = 'ativo'): Product
    {
        $category = Category::firstOrCreate(['slug' => 'aventura'], ['name' => 'Aventura']);

        return Product::create(['name' => 'Jogo '.$sku, 'sku' => $sku, 'price' => 49.9, 'status' => $status, 'category_id' => $category->id]);
    }

    private function admin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'status' => 'ativo']));
    }

    private function data(Product $game): array
    {
        return $game->only(['name', 'sku', 'price', 'status', 'category_id']);
    }

    public function test_admin_can_create_game_with_description_and_ordered_related_games(): void
    {
        $this->admin();
        $first = $this->game('FIRST');
        $second = $this->game('SECOND');
        $response = $this->postJson('/api/admin/products', [
            ...$this->data($first), 'sku' => 'NEW', 'description' => 'Descrição completa',
            'related_product_ids' => [$second->id, $first->id],
        ])->assertCreated()->assertJsonPath('data.description', 'Descrição completa')
            ->assertJsonPath('data.relatedProducts.0.id', $second->id)
            ->assertJsonPath('data.relatedProducts.1.id', $first->id);

        $this->assertDatabaseHas('product_relations', ['product_id' => $response->json('data.id'), 'related_product_id' => $second->id, 'position' => 0]);
        $this->assertDatabaseCount('product_relations', 2);
        $this->getJson('/api/admin/products/'.$response->json('data.id'))->assertJsonCount(2, 'data.relatedProducts');
    }

    public function test_updates_replace_preserve_or_clear_the_selection(): void
    {
        $this->admin();
        $game = $this->game('MAIN');
        $first = $this->game('FIRST');
        $second = $this->game('SECOND');
        $game->relatedProducts()->attach($first->id);

        $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'related_product_ids' => [$second->id]])
            ->assertOk()->assertJsonCount(1, 'data.relatedProducts')->assertJsonPath('data.relatedProducts.0.id', $second->id);
        $this->assertDatabaseMissing('product_relations', ['product_id' => $game->id, 'related_product_id' => $first->id]);
        $this->putJson('/api/admin/products/'.$game->id, $this->data($game))->assertOk()->assertJsonCount(1, 'data.relatedProducts');
        $this->post('/api/admin/products/'.$game->id, [...$this->data($game), '_method' => 'PUT', 'related_product_ids' => ''], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonCount(0, 'data.relatedProducts');
        $this->assertDatabaseCount('product_relations', 0);
    }

    public function test_public_details_show_only_available_related_games_in_selected_order(): void
    {
        $game = $this->game('MAIN');
        $first = $this->game('FIRST');
        $second = $this->game('SECOND');
        $hidden = $this->game('HIDDEN', 'inativo');
        $deleted = $this->game('DELETED');
        $game->relatedProducts()->sync([
            $second->id => ['position' => 0], $hidden->id => ['position' => 1],
            $first->id => ['position' => 2], $deleted->id => ['position' => 3],
        ]);
        $deleted->delete();
        $this->getJson('/api/products/'.$game->id)->assertOk()->assertJsonCount(2, 'data.relatedProducts')
            ->assertJsonPath('data.relatedProducts.0.id', $second->id)->assertJsonPath('data.relatedProducts.1.id', $first->id)
            ->assertJsonMissingPath('data.relatedProducts.0.relatedProducts');
        $this->getJson('/api/products/'.$first->id)->assertOk()->assertJsonCount(0, 'data.relatedProducts');
    }

    public function test_invalid_selections_are_rejected_without_changing_saved_data(): void
    {
        $this->admin();
        $game = $this->game('MAIN');
        $related = $this->game('RELATED');
        $deleted = $this->game('DELETED');
        $deleted->delete();
        $game->relatedProducts()->attach($related->id);
        foreach ([[$game->id], [$related->id, $related->id], [999999], [$deleted->id], ['invalid']] as $ids) {
            $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'name' => 'Não salvar', 'related_product_ids' => $ids])
                ->assertUnprocessable()->assertJsonValidationErrors('related_product_ids.0');
        }
        $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'related_product_ids' => array_fill(0, 7, $related->id)])
            ->assertUnprocessable()->assertJsonValidationErrors('related_product_ids');
        $this->assertSame('Jogo MAIN', $game->fresh()->name);
        $this->assertDatabaseCount('product_relations', 1);
    }

    public function test_guests_and_customers_cannot_change_recommendations(): void
    {
        $game = $this->game('MAIN');
        $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'related_product_ids' => []])->assertUnauthorized();
        Sanctum::actingAs(User::factory()->create(['role' => 'customer', 'status' => 'ativo']));
        $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'related_product_ids' => []])->assertForbidden();
        $this->assertDatabaseCount('product_relations', 0);
    }

    public function test_admin_search_finds_games_beyond_the_first_page_and_keeps_saved_selection(): void
    {
        $this->admin();
        $game = $this->game('MAIN');
        $game->relatedProducts()->attach($this->game('RELATED')->id);
        for ($index = 0; $index < 11; $index++) {
            $this->game('OTHER'.$index);
        }

        $this->getJson('/api/admin/products?search=MAIN')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $game->id)->assertJsonCount(1, 'data.0.relatedProducts');
        $this->getJson('/api/admin/products?page=2')->assertOk()->assertJsonCount(3, 'data');
    }
}
