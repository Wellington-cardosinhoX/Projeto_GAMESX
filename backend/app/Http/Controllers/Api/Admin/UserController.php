<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', Rule::in(['ativo', 'bloqueado'])],
            'role' => ['nullable', Rule::in(['admin', 'customer'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return User::query()
            ->select(['id', 'name', 'email', 'role', 'status', 'created_at'])
            ->withCount('orders')
            ->withSum('orders', 'total')
            ->withMax('orders', 'created_at')
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', '%'.$search.'%')
                        ->orWhere('email', 'like', '%'.$search.'%');
                });
            })
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['role'] ?? null, fn ($query, $role) => $query->where('role', $role))
            ->orderByDesc('id')
            ->paginate(15);
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        $user = User::create($data);

        return response()->json($user, 201);
    }

    public function update(Request $request, User $user)
    {
        $data = $request->validate($this->rules($user));

        return DB::transaction(function () use ($request, $user, $data) {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);

            if ($user->id === $request->user()->id) {
                if (($data['status'] ?? $user->status) !== 'ativo'
                    || ($data['role'] ?? $user->role) !== 'admin') {
                    throw ValidationException::withMessages([
                        'status' => ['Você não pode desativar sua própria conta ou remover sua permissão de administrador.'],
                    ]);
                }
            }

            $revokeTokens = (isset($data['status']) && $data['status'] !== $user->status)
                || (isset($data['role']) && $data['role'] !== $user->role)
                || isset($data['password']);

            $user->update($data);

            if ($revokeTokens) {
                $user->tokens()->delete();
            }

            return $user;
        });
    }

    private function rules(?User $user = null): array
    {
        $required = $user ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'required', 'string', 'max:100'],
            'email' => [$required, 'required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user)],
            'role' => [$required, 'required', Rule::in(['admin', 'customer'])],
            'status' => [$required, 'required', Rule::in(['ativo', 'bloqueado'])],
            'password' => [$required, 'required', 'string', 'min:8', 'confirmed'],
        ];
    }
}
