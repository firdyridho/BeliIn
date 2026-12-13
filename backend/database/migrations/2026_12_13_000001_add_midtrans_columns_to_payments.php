<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (! Schema::hasColumn('payments', 'snap_token')) {
                $table->string('snap_token', 255)->nullable()->after('provider_payment_id');
            }
            if (! Schema::hasColumn('payments', 'checkout_url')) {
                $table->string('checkout_url', 500)->nullable()->after('snap_token');
            }
            if (! Schema::hasColumn('payments', 'gateway_payload_json')) {
                $table->json('gateway_payload_json')->nullable()->after('checkout_url');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            foreach (['snap_token', 'checkout_url', 'gateway_payload_json'] as $col) {
                if (Schema::hasColumn('payments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
