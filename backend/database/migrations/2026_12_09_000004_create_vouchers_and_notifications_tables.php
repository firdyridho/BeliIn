<?php

use App\Modules\Order\Models\Voucher;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vouchers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('title', 120);
            $table->string('discount_type', 20)->default('fixed'); // fixed, percent
            $table->unsignedBigInteger('discount_value');
            $table->unsignedBigInteger('min_subtotal')->default(0);
            $table->unsignedBigInteger('max_discount')->nullable();
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::create('user_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 40)->default('info');
            $table->string('title', 160);
            $table->text('message');
            $table->string('link', 255)->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'read_at']);
        });

        if (! app()->environment('testing')) {
            Voucher::firstOrCreate(
                ['code' => 'BELIINHEMAT'],
                [
                    'title' => 'Potongan Langsung Rp 15.000',
                    'discount_type' => 'fixed',
                    'discount_value' => 15000,
                    'min_subtotal' => 100000,
                    'max_discount' => 15000,
                    'is_active' => true,
                ]
            );

            Voucher::firstOrCreate(
                ['code' => 'DISKON10'],
                [
                    'title' => 'Diskon 10% s/d Rp 50.000',
                    'discount_type' => 'percent',
                    'discount_value' => 10,
                    'min_subtotal' => 50000,
                    'max_discount' => 50000,
                    'is_active' => true,
                ]
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('user_notifications');
        Schema::dropIfExists('vouchers');
    }
};
