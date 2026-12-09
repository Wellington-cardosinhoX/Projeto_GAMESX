<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function update(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users')->ignore($user->id)],
            'current_password' => ['required_with:password', 'nullable', 'current_password:sanctum'],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:1024'],
            'remove_avatar' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($request, $user, $data) {
            $user->name = $data['name'];
            if ($user->email !== $data['email']) {
                $user->email_verified_at = null;
            }
            $user->email = $data['email'];
            if (! empty($data['password'])) {
                $user->password = $data['password'];
                $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
            }
            if ($request->boolean('remove_avatar')) {
                $user->avatar_url = null;
            }
            if ($request->hasFile('avatar')) {
                $file = $request->file('avatar');
                $user->avatar_url = 'data:'.$file->getMimeType().';base64,'.base64_encode($file->get());
            }
            $user->save();
            $user->notifications()->create([
                'id' => (string) Str::uuid(),
                'type' => 'profile.updated',
                'data' => [
                    'title' => 'Perfil atualizado',
                    'message' => ! empty($data['password'])
                        ? 'Sua senha foi alterada e as outras sessões foram encerradas.'
                        : 'As alterações do seu perfil foram salvas com sucesso.',
                ],
            ]);
        });

        return $user->only(['id', 'name', 'email', 'role', 'avatar_url']);
    }

    public function notifications(Request $request)
    {
        return [
            'items' => $request->user()->notifications()->latest()->limit(30)->get(),
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ];
    }

    public function readNotifications(Request $request)
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }
}
