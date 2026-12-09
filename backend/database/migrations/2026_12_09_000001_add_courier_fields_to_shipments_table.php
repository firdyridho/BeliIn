<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shipments', function (Blueprint $table) {
            $table->foreignId('courier_id')->nullable()->after('seller_order_id')->constrained('users')->nullOnDelete();
            $table->timestamp('assigned_at')->nullable()->after('weight_gram');
            $table->string('delivery_proof_note', 255)->nullable()->after('delivered_at');
            $table->string('delivery_proof_image', 500)->nullable()->after('delivery_proof_note');

            $table->index(['courier_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('shipments', function (Blueprint $table) {
            $table->dropIndex(['courier_id', 'status']);
            $table->dropConstrainedForeignId('courier_id');
            $table->dropColumn(['assigned_at', 'delivery_proof_note', 'delivery_proof_image']);
        });
    }
};
