<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('financial_policies', function (Blueprint $table) {
            $table->id();
            $table->string('commission_mode', 20)->default('global'); // global, custom
            $table->string('buyer_service_fee_type', 20)->default('flat'); // flat, percent
            $table->unsignedBigInteger('buyer_service_fee_value')->default(1000);
            $table->unsignedBigInteger('buyer_service_fee_max')->nullable();
            $table->string('seller_payout_fee_type', 20)->default('flat'); // flat, percent
            $table->unsignedBigInteger('seller_payout_fee_value')->default(0);
            $table->unsignedBigInteger('min_payout_amount')->default(10000);
            $table->boolean('payout_auto_approve')->default(true);
            $table->unsignedInteger('reservation_ttl_minutes')->default(15);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('notes', 500)->nullable();
            $table->timestamps();
        });

        Schema::create('commission_rules', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('scope_type', 20)->default('global'); // global, category, store
            $table->foreignId('category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->foreignId('store_id')->nullable()->constrained('stores')->nullOnDelete();
            $table->unsignedInteger('rate_basis_points')->default(500); // 500 = 5.00%
            $table->unsignedBigInteger('fixed_amount')->default(0);
            $table->integer('priority')->default(0);
            $table->timestamp('effective_from')->nullable();
            $table->timestamp('effective_until')->nullable();
            $table->string('status', 20)->default('active'); // active, inactive
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['scope_type', 'status']);
            $table->index(['category_id', 'status']);
            $table->index(['store_id', 'status']);
        });

        Schema::create('commission_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_item_id')->unique()->constrained('order_items')->cascadeOnDelete();
            $table->foreignId('seller_order_id')->constrained('seller_orders')->cascadeOnDelete();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('commission_rule_id')->nullable()->constrained('commission_rules')->nullOnDelete();
            $table->string('scope_type', 20)->default('global');
            $table->unsignedInteger('rate_basis_points');
            $table->unsignedBigInteger('fixed_amount')->default(0);
            $table->unsignedBigInteger('commission_amount');
            $table->json('snapshot_json')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['store_id', 'created_at']);
            $table->index(['seller_order_id']);
        });

        Schema::create('reconciliations', function (Blueprint $table) {
            $table->id();
            $table->string('reference_number', 60)->unique();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedBigInteger('expected_payments_total')->default(0);
            $table->unsignedBigInteger('ledger_credits_total')->default(0);
            $table->unsignedBigInteger('seller_payouts_total')->default(0);
            $table->unsignedBigInteger('refunds_total')->default(0);
            $table->bigInteger('net_expected_cash')->default(0);
            $table->bigInteger('net_ledger_cash')->default(0);
            $table->bigInteger('discrepancy_amount')->default(0);
            $table->string('status', 20)->default('matched'); // matched, discrepancy, resolved
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['period_start', 'period_end']);
            $table->index(['status', 'created_at']);
        });

        Schema::create('financial_adjustments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reconciliation_id')->nullable()->constrained('reconciliations')->nullOnDelete();
            $table->foreignId('ledger_entry_id')->nullable()->constrained('financial_ledger_entries')->nullOnDelete();
            $table->string('account_owner_type', 30)->default('platform'); // platform, seller
            $table->unsignedBigInteger('account_owner_id')->default(1);
            $table->string('adjustment_type', 30); // correction, reversal, manual_credit, manual_debit
            $table->string('direction', 10); // credit, debit
            $table->unsignedBigInteger('amount');
            $table->text('reason');
            $table->foreignId('created_by')->constrained('users');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['account_owner_type', 'account_owner_id'], 'fin_adj_owner_idx');
            $table->index(['reconciliation_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('financial_adjustments');
        Schema::dropIfExists('reconciliations');
        Schema::dropIfExists('commission_snapshots');
        Schema::dropIfExists('commission_rules');
        Schema::dropIfExists('financial_policies');
    }
};
