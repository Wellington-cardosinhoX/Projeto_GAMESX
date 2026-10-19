<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $jogos = [
            ['CYBERPUNK',     'GM-4554', 200.00, 'acao'],
            ['GTA 6',         'GM-1001', 349.90, 'acao'],
            ['ZELDA',         'GM-2001', 299.00, 'aventura'],
            ['GOD OF WAR',    'GM-1002', 249.90, 'acao'],
            ['THE WITCHER 3', 'GM-3001', 129.90, 'rpg'],
            ['ELDEN RING',    'GM-3002', 229.90, 'rpg'],
            ['FORZA HORIZON', 'GM-4001', 199.90, 'corrida'],
            ['FIFA 26',       'GM-5001', 279.90, 'esportes'],
        ];

        foreach ($jogos as [$nome, $sku, $preco, $slug]) {
            $categoria = Category::where('slug', $slug)->first();

            Product::create([
                'name'        => $nome,
                'sku'         => $sku,
                'price'       => $preco,
                'category_id' => $categoria->id,
            ]);
        }
    }
}