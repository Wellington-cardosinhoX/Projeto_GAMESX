<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private function loginUser(): User
    {
        $user = User::factory()->create(['status' => 'ativo']);
        $this->withToken($user->createToken('test')->plainTextToken);

        return $user;
    }

    public function test_guest_cannot_access_profile_or_notifications(): void
    {
        $this->postJson('/api/profile', [])->assertUnauthorized();
        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->patchJson('/api/notifications/read')->assertUnauthorized();
    }

    public function test_profile_updates_only_own_allowed_fields_and_generates_notification(): void
    {
        $user = $this->loginUser();
        $other = User::factory()->create();
        $this->postJson('/api/profile', ['name' => 'Novo nome', 'email' => 'novo@example.com', 'role' => 'admin', 'id' => $other->id])
            ->assertOk()->assertJsonPath('name', 'Novo nome')->assertJsonPath('role', 'customer')->assertJsonMissingPath('password');
        $this->assertSame($other->name, $other->fresh()->name);
        $this->assertNull($user->fresh()->email_verified_at);
        $this->getJson('/api/me')->assertOk()->assertJsonPath('email', 'novo@example.com');
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread_count', 1)->assertJsonCount(1, 'items');
        $this->patchJson('/api/notifications/read')->assertNoContent();
        $this->getJson('/api/notifications')->assertJsonPath('unread_count', 0);
    }

    public function test_duplicate_email_and_wrong_password_are_rejected(): void
    {
        $user = $this->loginUser();
        $other = User::factory()->create();
        $this->postJson('/api/profile', ['name' => 'Nome', 'email' => $other->email])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/profile', ['name' => 'Nome', 'email' => $user->email,
            'password' => 'newpassword123', 'password_confirmation' => 'newpassword123', 'current_password' => 'wrong'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->assertTrue(Hash::check('password', $user->fresh()->password));
    }

    public function test_password_change_revokes_other_sessions(): void
    {
        $user = $this->loginUser();
        $otherToken = $user->createToken('other')->accessToken;
        $this->postJson('/api/profile', ['name' => $user->name, 'email' => $user->email,
            'password' => 'newpassword123', 'password_confirmation' => 'newpassword123', 'current_password' => 'password'])
            ->assertOk();
        $this->assertTrue(Hash::check('newpassword123', $user->fresh()->password));
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $otherToken->id]);
        $this->assertSame(1, $user->tokens()->count());
    }

    public function test_photo_can_be_uploaded_and_removed_and_invalid_files_are_rejected(): void
    {
        $user = $this->loginUser();
        $data = ['name' => $user->name, 'email' => $user->email];
        $photo = UploadedFile::fake()->image('avatar.png', 40, 40);
        $response = $this->post('/api/profile', [...$data, 'avatar' => $photo], ['Accept' => 'application/json'])->assertOk();
        $this->assertStringStartsWith('data:image/png;base64,', $response->json('avatar_url'));
        $this->postJson('/api/profile', [...$data, 'remove_avatar' => true])->assertOk()->assertJsonPath('avatar_url', null);
        $this->post('/api/profile', [...$data, 'avatar' => UploadedFile::fake()->create('bad.svg', 10, 'image/svg+xml')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    }

    public function test_notifications_are_isolated_between_accounts(): void
    {
        $user = $this->loginUser();
        $other = User::factory()->create();
        $other->notifications()->create(['id' => (string) Str::uuid(), 'type' => 'test', 'data' => ['title' => 'Privada']]);
        $this->getJson('/api/notifications')->assertOk()->assertJsonCount(0, 'items');
        $this->patchJson('/api/notifications/read')->assertNoContent();
        $this->assertSame(1, $other->unreadNotifications()->count());
    }
}
