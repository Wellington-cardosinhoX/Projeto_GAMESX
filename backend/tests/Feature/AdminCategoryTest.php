<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_categories(): void
    {
        $this->getJson('/api/admin/categories')->assertUnauthorized();
        $this->postJson('/api/admin/categories', ['name' => 'Aventura'])->assertUnauthorized();
    }

    public function test_non_admins_cannot_access_categories(): void
    {
        $user = new User;
        $user->role = 'customer';
        Sanctum::actingAs($user);

        $this->getJson('/api/admin/categories')->assertForbidden();
        $this->postJson('/api/admin/categories', ['name' => 'Aventura'])->assertForbidden();
    }

    public function test_admin_can_create_and_list_categories(): void
    {
        $this->authenticateAdmin();

        $this->postJson('/api/admin/categories', ['name' => ' Ação '])
            ->assertCreated()->assertJsonPath('name', 'Ação');
        $this->assertDatabaseHas('categories', ['name' => 'Ação', 'slug' => 'acao']);
        $this->getJson('/api/admin/categories')->assertOk()->assertJsonCount(1);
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

    private function authenticateAdmin(): void
    {
        $user = new User;
        $user->role = 'admin';
        Sanctum::actingAs($user);
    }
}
