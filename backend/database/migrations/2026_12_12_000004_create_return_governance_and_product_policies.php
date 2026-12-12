<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('return_policies')) {
            Schema::create('return_policies', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('min_return_window_days')->default(3);
                $table->unsignedInteger('max_return_window_days')->default(14);
                $table->boolean('require_evidence_image')->default(true);
                $table->json('allowed_reason_codes_json')->nullable();
                $table->text('policy_guidelines')->nullable();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'return_window_days')) {
                $table->unsignedInteger('return_window_days')->nullable()->after('height_mm');
            }
            if (! Schema::hasColumn('products', 'return_policy_note')) {
                $table->text('return_policy_note')->nullable()->after('return_window_days');
            }
        });

        Schema::table('return_requests', function (Blueprint $table) {
            if (! Schema::hasColumn('return_requests', 'moderator_id')) {
                $table->foreignId('moderator_id')->nullable()->after('status')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('return_requests', 'moderator_note')) {
                $table->text('moderator_note')->nullable()->after('moderator_id');
            }
            if (! Schema::hasColumn('return_requests', 'moderator_reviewed_at')) {
                $table->timestamp('moderator_reviewed_at')->nullable()->after('moderator_note');
            }
        });
    }

    public function down(): void
    {
        Schema::table('return_requests', function (Blueprint $table) {
            foreach (['moderator_id', 'moderator_note', 'moderator_reviewed_at'] as $col) {
                if (Schema::hasColumn('return_requests', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('products', function (Blueprint $table) {
            foreach (['return_window_days', 'return_policy_note'] as $col) {
                if (Schema::hasColumn('products', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::dropIfExists('return_policies');
    }
};
