<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminUsersTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'ativo']);
        Sanctum::actingAs($admin);

        return $admin;
    }

    public function test_guests_and_customers_cannot_manage_users(): void
    {
        $this->getJson('/api/admin/users')->assertUnauthorized();
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->postJson('/api/admin/users', [])->assertForbidden();
        $this->patchJson('/api/admin/users/1', ['status' => 'bloqueado'])->assertForbidden();
    }

    public function test_list_aggregates_only_the_orders_of_each_user_and_filters_results(): void
    {
        $this->admin();
        $customer = User::factory()->create(['name' => 'Cliente Teste', 'email' => 'cliente@example.com']);
        $other = User::factory()->create();
        Order::create(['user_id' => $customer->id, 'total' => 120, 'status' => 'pago', 'created_at' => now()->subDay()]);
        Order::create(['user_id' => $customer->id, 'total' => 80, 'status' => 'pendente']);
        Order::create(['user_id' => $other->id, 'total' => 900, 'status' => 'pago']);

        $response = $this->getJson('/api/admin/users?search=cliente@example.com&role=customer&status=ativo');
        $response->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $customer->id)
            ->assertJsonPath('data.0.orders_count', 2)
            ->assertJsonPath('total', 1)
            ->assertJsonMissingPath('data.0.password');
        $this->assertEquals(200, $response->json('data.0.orders_sum_total'));
        $this->assertNotNull($response->json('data.0.orders_max_created_at'));
        $this->getJson('/api/admin/users?search=cliente@example.com&status=bloqueado')
            ->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_admin_can_create_user_with_hashed_password_and_validation(): void
    {
        $this->admin();
        $data = ['name' => 'Novo cliente', 'email' => 'novo@example.com', 'role' => 'customer',
            'status' => 'ativo', 'password' => 'password123', 'password_confirmation' => 'password123'];
        $this->postJson('/api/admin/users', $data)->assertCreated()->assertJsonMissingPath('password');
        $this->assertTrue(Hash::check('password123', User::where('email', $data['email'])->firstOrFail()->password));
        $this->postJson('/api/admin/users', $data)->assertUnprocessable()->assertJsonValidationErrors('email');
        $data['email'] = 'outro@example.com';
        $data['password_confirmation'] = 'different';
        $this->postJson('/api/admin/users', $data)->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_status_change_revokes_tokens_preserves_orders_and_blocks_login(): void
    {
        $this->admin();
        $customer = User::factory()->create();
        $customer->createToken('session');
        Order::create(['user_id' => $customer->id, 'total' => 50, 'status' => 'pago']);

        $this->patchJson('/api/admin/users/'.$customer->id, ['status' => 'bloqueado'])
            ->assertOk()->assertJsonPath('status', 'bloqueado');
        $this->assertSame(0, $customer->tokens()->count());
        $this->assertSame(1, $customer->orders()->count());
        $this->postJson('/api/login', ['email' => $customer->email, 'password' => 'password'])->assertForbidden();
        $this->patchJson('/api/admin/users/'.$customer->id, ['status' => 'ativo'])->assertOk();
        $this->postJson('/api/login', ['email' => $customer->email, 'password' => 'password'])->assertOk();
    }

    public function test_admin_cannot_disable_or_demote_self(): void
    {
        $admin = $this->admin();
        $this->patchJson('/api/admin/users/'.$admin->id, ['status' => 'bloqueado'])->assertUnprocessable();
        $this->patchJson('/api/admin/users/'.$admin->id, ['role' => 'customer'])->assertUnprocessable();
        $this->assertSame('ativo', $admin->fresh()->status);
        $this->assertSame('admin', $admin->fresh()->role);
    }

    public function test_disabled_accounts_cannot_use_existing_tokens(): void
    {
        $user = User::factory()->create(['role' => 'admin', 'status' => 'bloqueado']);
        $token = $user->createToken('old-session')->plainTextToken;
        $this->withToken($token)->getJson('/api/me')->assertForbidden();
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_edit_can_change_profile_without_password_and_validates_roles(): void
    {
        $this->admin();
        $user = User::factory()->create();
        $password = $user->password;
        $this->patchJson('/api/admin/users/'.$user->id, ['name' => 'Nome atualizado', 'role' => 'admin'])
            ->assertOk()->assertJsonPath('name', 'Nome atualizado')->assertJsonPath('role', 'admin');
        $this->assertSame($password, $user->fresh()->password);
        $this->patchJson('/api/admin/users/'.$user->id, ['role' => 'superadmin'])
            ->assertUnprocessable()->assertJsonValidationErrors('role');
    }

    public function test_list_is_paginated_and_includes_users_without_orders(): void
    {
        $this->admin();
        User::factory()->count(16)->create();
        $response = $this->getJson('/api/admin/users');
        $response->assertOk()->assertJsonCount(15, 'data')->assertJsonPath('last_page', 2)
            ->assertJsonPath('total', 17)->assertJsonPath('data.0.orders_count', 0);
        $this->getJson('/api/admin/users?page=2')->assertOk()->assertJsonCount(2, 'data');
    }
}
