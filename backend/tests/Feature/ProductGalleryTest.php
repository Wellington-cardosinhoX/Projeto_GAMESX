<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductGalleryTest extends TestCase
{
    use RefreshDatabase;

    private function game(): Product
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'status' => 'ativo']));
        $category = Category::create(['name' => 'Aventura', 'slug' => 'aventura']);

        return Product::create(['name' => 'Jogo', 'sku' => 'GALLERY', 'price' => 50, 'status' => 'ativo', 'category_id' => $category->id]);
    }

    private function data(Product $game): array
    {
        return $game->only(['name', 'sku', 'price', 'status', 'category_id']);
    }

    private function image(Product $game, bool $cover = false, int $position = 1): ProductImage
    {
        $path = UploadedFile::fake()->image('image.jpg')->store('products', 'public');

        return $game->images()->create(['path' => $path, 'is_cover' => $cover, 'position' => $position]);
    }

    public function test_admin_creates_cover_and_multiple_gallery_images_visible_in_details(): void
    {
        $game = $this->game();
        $response = $this->post('/api/admin/products', [
            ...$this->data($game), 'sku' => 'NEW-GALLERY',
            'image' => UploadedFile::fake()->image('cover.jpg'),
            'gallery_images' => [UploadedFile::fake()->image('first.png'), UploadedFile::fake()->image('second.jpg')],
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonCount(3, 'data.images')
            ->assertJsonPath('data.images.0.isCover', true)->assertJsonPath('data.images.1.isCover', false);

        $created = Product::findOrFail($response->json('data.id'));
        foreach ($created->images as $image) {
            Storage::disk('public')->assertExists($image->path);
        }
        $this->assertSame([0, 1, 2], $created->images->pluck('position')->all());
        $this->getJson('/api/products/'.$created->id)->assertOk()->assertJsonCount(3, 'data.images')
            ->assertJsonPath('data.images.0.url', $response->json('data.coverUrl'));
    }

    public function test_edit_adds_and_removes_gallery_images_without_changing_cover(): void
    {
        $game = $this->game();
        $cover = $this->image($game, true, 0);
        $removed = $this->image($game);
        $kept = $this->image($game, false, 2);
        $this->post('/api/admin/products/'.$game->id, [
            ...$this->data($game), '_method' => 'PUT', 'removed_image_ids' => [$removed->id],
            'gallery_images' => [UploadedFile::fake()->image('new.png')],
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonCount(3, 'data.images')
            ->assertJsonPath('data.images.0.id', $cover->id)->assertJsonPath('data.images.1.id', $kept->id);
        Storage::disk('public')->assertMissing($removed->path);
        Storage::disk('public')->assertExists($cover->path);
        Storage::disk('public')->assertExists($kept->path);
        $this->getJson('/api/admin/products/'.$game->id)->assertOk()->assertJsonCount(3, 'data.images');
        $this->putJson('/api/admin/products/'.$game->id, $this->data($game))->assertOk()->assertJsonCount(3, 'data.images');
    }

    public function test_gallery_removal_cannot_delete_cover_or_another_games_image(): void
    {
        $game = $this->game();
        $cover = $this->image($game, true, 0);
        $other = Product::create([...$this->data($game), 'sku' => 'OTHER']);
        $foreign = $this->image($other);
        foreach ([$cover->id, $foreign->id, 999999] as $id) {
            $this->putJson('/api/admin/products/'.$game->id, [...$this->data($game), 'removed_image_ids' => [$id]])
                ->assertUnprocessable()->assertJsonValidationErrors('removed_image_ids.0');
        }
        Storage::disk('public')->assertExists($cover->path);
        Storage::disk('public')->assertExists($foreign->path);
        $this->assertDatabaseCount('product_images', 2);
    }

    public function test_gallery_limit_counts_existing_images_and_allows_replacing_one(): void
    {
        $game = $this->game();
        for ($i = 1; $i <= 8; $i++) {
            $this->image($game, false, $i);
        }
        $payload = [...$this->data($game), '_method' => 'PUT', 'gallery_images' => [UploadedFile::fake()->image('new.jpg')]];
        $this->post('/api/admin/products/'.$game->id, $payload, ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('gallery_images');
        $this->assertSame(8, $game->images()->count());
        $this->post('/api/admin/products/'.$game->id, [...$payload, 'removed_image_ids' => [$game->images()->first()->id]], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonCount(8, 'data.images');
    }

    public function test_invalid_or_oversized_uploads_do_not_remove_existing_images(): void
    {
        $game = $this->game();
        $existing = $this->image($game);
        foreach ([UploadedFile::fake()->create('bad.svg', 10, 'image/svg+xml'), UploadedFile::fake()->image('large.jpg')->size(2049)] as $file) {
            $this->post('/api/admin/products/'.$game->id, [
                ...$this->data($game), '_method' => 'PUT', 'removed_image_ids' => [$existing->id], 'gallery_images' => [$file],
            ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('gallery_images.0');
        }
        Storage::disk('public')->assertExists($existing->path);
        $this->assertDatabaseCount('product_images', 1);
    }

    public function test_failed_database_write_cleans_new_files_and_preserves_existing_gallery(): void
    {
        $game = $this->game();
        $existing = $this->image($game);
        ProductImage::creating(function () {
            throw new \RuntimeException('Simulated failure');
        });
        try {
            $this->post('/api/admin/products/'.$game->id, [
                ...$this->data($game), '_method' => 'PUT', 'removed_image_ids' => [$existing->id],
                'gallery_images' => [UploadedFile::fake()->image('new.jpg')],
            ], ['Accept' => 'application/json'])->assertStatus(500);
        } finally {
            ProductImage::flushEventListeners();
        }
        $this->assertDatabaseHas('product_images', ['id' => $existing->id]);
        $this->assertSame([$existing->path], Storage::disk('public')->allFiles('products'));
    }

    public function test_total_upload_size_is_limited_and_customers_cannot_upload(): void
    {
        $game = $this->game();
        $files = [];
        for ($i = 0; $i < 6; $i++) {
            $files[] = UploadedFile::fake()->image('image'.$i.'.jpg')->size(2048);
        }
        $this->post('/api/admin/products/'.$game->id, [...$this->data($game), '_method' => 'PUT', 'gallery_images' => $files], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('gallery_images');
        Sanctum::actingAs(User::factory()->create(['role' => 'customer', 'status' => 'ativo']));
        $this->post('/api/admin/products/'.$game->id, [...$this->data($game), '_method' => 'PUT', 'gallery_images' => [UploadedFile::fake()->image('new.jpg')]], ['Accept' => 'application/json'])->assertForbidden();

        $this->assertDatabaseCount('product_images', 0);
    }
}
