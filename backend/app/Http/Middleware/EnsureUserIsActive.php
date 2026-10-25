<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->status !== 'ativo') {
            $request->user()?->tokens()->delete();

            return response()->json(['message' => 'Conta desativada. Entre em contato com o administrador.'], 403);
        }

        return $next($request);
    }
}
