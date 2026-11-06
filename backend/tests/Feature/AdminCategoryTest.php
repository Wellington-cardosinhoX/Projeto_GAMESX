<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_categories(): void
    {
        $this->getJson('/api/admin/categories')->assertUnauthorized();
        $this->postJson('/api/admin/categories', ['name' => 'Aventura'])->assertUnauthorized();
        $this->putJson('/api/admin/categories/1', ['name' => 'Aventura'])->assertUnauthorized();
    }

    public function test_non_admins_cannot_access_categories(): void
    {
        $user = new User;
        $user->role = 'customer';
        $user->status = 'ativo';
        Sanctum::actingAs($user);

        $this->getJson('/api/admin/categories')->assertForbidden();
        $this->postJson('/api/admin/categories', ['name' => 'Aventura'])->assertForbidden();
        $category = Category::create(['name' => 'Original', 'slug' => 'original']);
        $this->putJson('/api/admin/categories/'.$category->id, ['name' => 'Aventura'])->assertForbidden();
        $this->assertDatabaseHas('categories', ['id' => $category->id, 'name' => 'Original']);
    }

    public function test_admin_can_create_and_list_categories(): void
    {
        $this->authenticateAdmin();

        $this->postJson('/api/admin/categories', ['name' => ' Ação '])
            ->assertCreated()->assertJsonPath('name', 'Ação');
        $this->assertDatabaseHas('categories', ['name' => 'Ação', 'slug' => 'acao']);
        $this->getJson('/api/admin/categories')->assertOk()->assertJsonCount(1);
    }

    public function test_category_count_ignores_soft_deleted_products(): void
    {
        $this->authenticateAdmin();
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        Product::create([
            'name' => 'Jogo atual',
            'sku' => 'ATUAL-1',
            'price' => 100,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);
        $deleted = Product::create([
            'name' => 'Jogo removido',
            'sku' => 'REMOVIDO-1',
            'price' => 100,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);
        $deleted->delete();

        $this->getJson('/api/admin/categories')
            ->assertOk()
            ->assertJsonPath('0.totalProdutos', 1);
    }

    public function test_admin_can_upload_category_image(): void
    {
        Storage::fake('public');
        $this->authenticateAdmin();

        $response = $this->post('/api/admin/categories', [
            'name' => 'Aventura',
            'image' => UploadedFile::fake()->image('aventura.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $category = Category::firstOrFail();
        $this->assertNotNull($category->image);
        Storage::disk('public')->assertExists($category->image);
        $response->assertJsonPath('imageUrl', asset('storage/'.$category->image));
        $this->getJson('/api/admin/categories')
            ->assertOk()
            ->assertJsonPath('0.imageUrl', asset('storage/'.$category->image));
    }

    public function test_invalid_names_and_slug_collisions_are_rejected(): void
    {
        $this->authenticateAdmin();
        Category::create(['name' => 'Ação', 'slug' => 'acao']);

        foreach (['', '   ', str_repeat('a', 61), 'Ação', 'Acao', '!!!'] as $name) {
            $this->postJson('/api/admin/categories', ['name' => $name])
                ->assertUnprocessable()->assertJsonValidationErrors('name');
        }
        $this->assertDatabaseCount('categories', 1);
    }

    public function test_admin_can_update_category_name_and_preserve_image(): void
    {
        $this->authenticateAdmin();
        $category = Category::create(['name' => 'Original', 'slug' => 'original', 'image' => 'categories/original.jpg']);

        $this->putJson('/api/admin/categories/'.$category->id, ['name' => ' Ação '])
            ->assertOk()
            ->assertJsonPath('id', $category->id)
            ->assertJsonPath('name', 'Ação')
            ->assertJsonPath('imageUrl', asset('storage/categories/original.jpg'));

        $this->assertDatabaseHas('categories', [
            'id' => $category->id, 'name' => 'Ação', 'slug' => 'acao', 'image' => 'categories/original.jpg',
        ]);
    }

    public function test_admin_can_update_category_image(): void
    {
        Storage::fake('public');
        $this->authenticateAdmin();
        Storage::disk('public')->put('categories/original.jpg', 'original');
        $category = Category::create([
            'name' => 'Aventura',
            'slug' => 'aventura',
            'image' => 'categories/original.jpg',
        ]);

        $response = $this->post('/api/admin/categories/'.$category->id, [
            '_method' => 'PUT',
            'name' => 'Aventura',
            'image' => UploadedFile::fake()->image('nova.jpg'),
        ], ['Accept' => 'application/json'])->assertOk();

        $category->refresh();
        $this->assertNotNull($category->image);
        $this->assertNotSame('categories/original.jpg', $category->image);
        Storage::disk('public')->assertExists($category->image);
        Storage::disk('public')->assertMissing('categories/original.jpg');
        $response->assertJsonPath('imageUrl', asset('storage/'.$category->image));
    }

    public function test_admin_can_save_unchanged_category_name(): void
    {
        $this->authenticateAdmin();
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);

        $this->putJson('/api/admin/categories/'.$category->id, ['name' => 'Aventura'])
            ->assertOk()->assertJsonPath('name', 'Aventura');

        $this->assertDatabaseHas('categories', ['id' => $category->id, 'name' => 'Aventura', 'slug' => 'aventura']);
    }

    public function test_invalid_category_updates_do_not_change_existing_data(): void
    {
        $this->authenticateAdmin();
        Category::create(['name' => 'Ação', 'slug' => 'acao']);
        $category = Category::create(['name' => 'Original', 'slug' => 'original']);

        foreach (['', '   ', str_repeat('a', 61), 'Ação', 'Acao', '!!!', ['invalid']] as $name) {
            $this->putJson('/api/admin/categories/'.$category->id, ['name' => $name])
                ->assertUnprocessable()->assertJsonValidationErrors('name');
        }

        $this->assertDatabaseHas('categories', ['id' => $category->id, 'name' => 'Original', 'slug' => 'original']);
        $this->assertDatabaseCount('categories', 2);
    }

    public function test_updating_missing_category_returns_not_found(): void
    {
        $this->authenticateAdmin();

        $this->putJson('/api/admin/categories/999', ['name' => 'Aventura'])->assertNotFound();

        $this->assertDatabaseCount('categories', 0);
    }

    public function test_admin_can_delete_category_with_only_soft_deleted_products(): void
    {
        $this->authenticateAdmin();
        $category = Category::create(['name' => 'Corrida', 'slug' => 'corrida']);
        $product = Product::create([
            'name' => 'Jogo removido',
            'sku' => 'CORRIDA-REMOVIDO',
            'price' => 100,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);
        $product->delete();

        $this->deleteJson('/api/admin/categories/'.$category->id)->assertNoContent();

        $this->assertSoftDeleted('categories', ['id' => $category->id]);
        $this->assertSoftDeleted('products', ['id' => $product->id]);
    }

    public function test_admin_cannot_delete_category_with_current_products(): void
    {
        $this->authenticateAdmin();
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);
        Product::create([
            'name' => 'Jogo atual',
            'sku' => 'AVENTURA-ATUAL',
            'price' => 100,
            'status' => 'ativo',
            'category_id' => $category->id,
        ]);

        $this->deleteJson('/api/admin/categories/'.$category->id)
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Não é possível excluir esta categoria porque ela possui 1 produto vinculado.');

        $this->assertDatabaseHas('categories', ['id' => $category->id, 'deleted_at' => null]);
    }

    private function authenticateAdmin(): void
    {
        $user = new User;
        $user->role = 'admin';
        $user->status = 'ativo';
        Sanctum::actingAs($user);
    }
}
