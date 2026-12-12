<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->unsignedInteger('commission_rate_snapshot')->nullable()->after('line_total_amount');
            $table->unsignedBigInteger('commission_amount_snapshot')->nullable()->after('commission_rate_snapshot');
        });

        Schema::table('seller_orders', function (Blueprint $table) {
            $table->unsignedBigInteger('commission_amount')->nullable()->after('shipping_amount');
        });
    }

    public function down(): void
    {
        Schema::table('seller_orders', function (Blueprint $table) {
            $table->dropColumn('commission_amount');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn(['commission_rate_snapshot', 'commission_amount_snapshot']);
        });
    }
};
