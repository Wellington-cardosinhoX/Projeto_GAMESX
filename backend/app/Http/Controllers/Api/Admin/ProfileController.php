<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function show(Request $request): array
    {
        return $request->user()->only([
            'id', 'name', 'display_name', 'email', 'phone', 'role', 'avatar_url',
        ]);
    }

    public function update(Request $request): array
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'display_name' => ['nullable', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        if ($user->email !== $data['email']) {
            $user->email_verified_at = null;
        }

        $user->fill(collect($data)->only(['name', 'display_name', 'email', 'phone'])->all());

        $user->save();

        return $user->only(['id', 'name', 'display_name', 'email', 'phone', 'role', 'avatar_url']);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password:sanctum'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();

        DB::transaction(function () use ($user, $data): void {
            $user->password = $data['password'];
            $user->save();

            $currentTokenId = $user->currentAccessToken()?->getKey();
            $user->tokens()->when($currentTokenId, fn ($query) => $query->where('id', '!=', $currentTokenId))->delete();
        });

        return response()->json(['message' => 'Senha atualizada com sucesso.']);
    }
}
