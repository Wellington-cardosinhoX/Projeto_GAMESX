<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $nomes = ['Ação', 'RPG', 'Aventura', 'Corrida', 'Esportes'];

        foreach ($nomes as $nome) {
            Category::create([
                'name' => $nome,
                'slug' => Str::slug($nome),
            ]);
        }
    }
}