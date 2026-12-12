<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->string('city', 120)->nullable()->after('description');
            $table->string('province', 120)->nullable()->after('city');
            $table->string('address_line', 500)->nullable()->after('province');
            $table->decimal('latitude', 10, 7)->nullable()->after('address_line');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
        });

        Schema::table('seller_orders', function (Blueprint $table) {
            $table->string('shipping_service_code', 50)->nullable()->after('shipping_amount');
            $table->string('buyer_notes', 500)->nullable()->after('shipping_service_code');
        });

        Schema::table('shipments', function (Blueprint $table) {
            $table->unsignedBigInteger('seller_order_id')->nullable()->change();
            $table->string('shipment_type', 20)->default('marketplace')->after('id'); // marketplace, walk_in
            $table->foreignId('created_by')->nullable()->after('courier_id')->constrained('users')->nullOnDelete();
            $table->string('walk_in_payment_status', 20)->nullable()->after('buyer_shipping_amount'); // paid, unpaid
            $table->string('package_notes', 500)->nullable()->after('weight_gram');
            $table->decimal('courier_lat', 10, 7)->nullable()->after('delivery_proof_image');
            $table->decimal('courier_lng', 10, 7)->nullable()->after('courier_lat');
            $table->timestamp('courier_location_updated_at')->nullable()->after('courier_lng');

            $table->index(['shipment_type', 'status']);
        });

        Schema::create('anterin_tariff_rules', function (Blueprint $table) {
            $table->id();
            $table->string('service_code', 50)->unique(); // reg, sameday, instant, cargo
            $table->string('service_name', 120);
            $table->unsignedBigInteger('base_fee');
            $table->unsignedBigInteger('per_km_rate');
            $table->unsignedBigInteger('per_kg_rate');
            $table->unsignedBigInteger('min_fee');
            $table->unsignedInteger('estimated_min_days')->default(1);
            $table->unsignedInteger('estimated_max_days')->default(2);
            $table->boolean('is_active')->default(true);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('anterin_tariff_proposals', function (Blueprint $table) {
            $table->id();
            $table->string('service_code', 50);
            $table->unsignedBigInteger('base_fee');
            $table->unsignedBigInteger('per_km_rate');
            $table->unsignedBigInteger('per_kg_rate');
            $table->unsignedBigInteger('min_fee');
            $table->unsignedInteger('estimated_min_days')->default(1);
            $table->unsignedInteger('estimated_max_days')->default(2);
            $table->string('reason', 500);
            $table->string('status', 20)->default('pending'); // pending, approved, rejected
            $table->foreignId('proposed_by')->constrained('users');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('review_note', 500)->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('anterin_tariff_proposals');
        Schema::dropIfExists('anterin_tariff_rules');

        Schema::table('shipments', function (Blueprint $table) {
            $table->dropIndex(['shipment_type', 'status']);
            $table->dropConstrainedForeignId('created_by');
            $table->dropColumn([
                'shipment_type',
                'walk_in_payment_status',
                'package_notes',
                'courier_lat',
                'courier_lng',
                'courier_location_updated_at',
            ]);
        });

        Schema::table('seller_orders', function (Blueprint $table) {
            $table->dropColumn(['shipping_service_code', 'buyer_notes']);
        });

        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn(['city', 'province', 'address_line', 'latitude', 'longitude']);
        });
    }
};
