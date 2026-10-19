<?php

namespace Database\Seeders;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class OrderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
       $orders = [
            ['ana@teste.com',   'pago',      ['GM-4554', 'GM-2001']],
            ['bruno@teste.com', 'pendente',  ['GM-1001']],
            ['carla@teste.com', 'enviado',   ['GM-3001', 'GM-4001']],
            ['diego@teste.com', 'cancelado', ['GM-1002', 'GM-5001']],
            ['elisa@teste.com', 'pendente',  ['GM-3002']],
        ];

        foreach ($orders as [$email, $status, $skus]) {
            $user = User::where('email', $email)->firstOrFail();
            $products = Product::whereIn('sku', $skus)->get();

            if ($products->count() !== count($skus)) {
                throw new \RuntimeException("Produtos do pedido de {$email} não foram encontrados.");
            }

            $order = Order::create([
                'user_id' => $user->id,
                'total' => $products->sum('price'),
                'status' => $status,
            ]);

            foreach ($products as $product) {
                $order->items()->create([
                    'product_id' => $product->id,
                    'unit_price' => $product->price,
                ]);
            }
        }
    }
}
