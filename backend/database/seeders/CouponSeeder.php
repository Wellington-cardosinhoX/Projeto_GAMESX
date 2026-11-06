<?php

namespace Database\Seeders;

use App\Models\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        Coupon::updateOrCreate(
            ['code' => 'GAMESX10'],
            [
                'type' => 'percentage',
                'value' => 10,
                'minimum_subtotal' => 50,
                'active' => true,
            ],
        );
    }
}
