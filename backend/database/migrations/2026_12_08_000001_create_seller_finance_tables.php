<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('seller_payout_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('sellers')->cascadeOnDelete();
            $table->string('account_type', 20)->default('card'); // card, bank
            $table->string('provider_name', 60); // BCA, Mandiri, BRI, BNI, Visa, Mastercard
            $table->string('holder_name', 120);
            $table->string('account_number_masked', 32);
            $table->string('account_number_last4', 4);
            $table->string('expiry_month', 2)->nullable();
            $table->string('expiry_year', 2)->nullable();
            $table->string('card_theme', 20)->default('dark'); // dark, blue, emerald, amber
            $table->boolean('is_default')->default(false);
            $table->string('status', 20)->default('active');
            $table->timestamps();

            $table->index(['seller_id', 'status']);
        });

        Schema::create('seller_payouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('sellers')->cascadeOnDelete();
            $table->foreignId('payout_account_id')->constrained('seller_payout_accounts')->restrictOnDelete();
            $table->string('reference_number', 50)->unique();
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('fee_amount')->default(0);
            $table->unsignedBigInteger('net_amount');
            $table->string('status', 20)->default('completed'); // pending, completed, rejected
            $table->string('notes', 255)->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();

            $table->index(['seller_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seller_payouts');
        Schema::dropIfExists('seller_payout_accounts');
    }
};
