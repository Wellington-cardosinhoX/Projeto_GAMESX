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

class ProductCoverTest extends TestCase
{
    use RefreshDatabase;

    public function test_editing_product_replaces_existing_cover(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'status' => 'ativo']));
        $category = Category::create(['name' => 'Luta', 'slug' => 'luta']);
        $product = Product::create(['name' => 'Jogo', 'sku' => 'GM-TEST', 'price' => 50, 'status' => 'ativo', 'category_id' => $category->id]);
        $oldPath = UploadedFile::fake()->image('old.jpg')->store('products', 'public');
        $product->images()->create(['path' => $oldPath, 'is_cover' => true, 'position' => 0]);

        $this->post('/api/admin/products/'.$product->id, [
            '_method' => 'PUT', 'name' => $product->name, 'sku' => $product->sku,
            'price' => 50, 'status' => 'ativo', 'category_id' => $category->id,
            'image' => UploadedFile::fake()->image('new.jpg'),
        ], ['Accept' => 'application/json'])->assertOk();

        $this->assertSame(1, $product->images()->count());
        $newCover = $product->images()->firstOrFail();
        $this->assertTrue($newCover->is_cover);
        $this->assertNotSame($oldPath, $newCover->path);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($newCover->path);

        $this->putJson('/api/admin/products/'.$product->id, [
            'name' => 'Nome atualizado', 'sku' => $product->sku,
            'price' => 60, 'status' => 'ativo', 'category_id' => $category->id,
        ])->assertOk();
        $this->assertSame($newCover->path, $product->images()->firstOrFail()->path);
        Storage::disk('public')->assertExists($newCover->path);
    }
}
