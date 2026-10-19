<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name'     => 'Admin',
            'email'    => 'admin@gamesx.com',
            'password' => 'admin123',
            'role'     => 'admin',
        ]);

        $clientes = [
            ['Ana Souza',  'ana@teste.com'],
            ['Bruno Lima', 'bruno@teste.com'],
            ['Carla Dias', 'carla@teste.com'],
            ['Diego Alves', 'diego@teste.com'],
            ['Elisa Rocha', 'elisa@teste.com'],
        ];

        foreach ($clientes as [$nome, $email]) {
            User::create([
                'name'     => $nome,
                'email'    => $email,
                'password' => 'senha123',
            ]);
        }
    }
}   
