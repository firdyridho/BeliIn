<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promo_events', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('subtitle')->nullable();
            $table->string('badge_text', 60)->default('Flash Deal');
            $table->string('banner_image_url')->nullable();
            $table->string('bg_gradient')->default('from-blue-700 via-blue-600 to-indigo-700');
            $table->unsignedTinyInteger('discount_percent')->default(15);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->boolean('is_featured')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('banners', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->string('badge_text', 60)->nullable();
            $table->string('cta_label', 60)->default('Belanja Sekarang');
            $table->string('cta_url')->default('/catalog');
            $table->string('image_url')->nullable();
            $table->string('bg_gradient')->default('from-blue-700 via-blue-600 to-cyan-600');
            $table->string('placement', 30)->default('hero_main'); // top_bar, hero_main, hero_side, promo_split
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('seller_ads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->string('badge_text', 60)->default('Pilihan Seller');
            $table->string('image_url')->nullable();
            $table->string('cta_url')->nullable();
            $table->string('placement', 30)->default('promo_split'); // hero_carousel, promo_split, featured_product
            $table->unsignedTinyInteger('discount_percent')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('status', 20)->default('active'); // active, paused, rejected
            $table->unsignedInteger('views_count')->default(0);
            $table->unsignedInteger('clicks_count')->default(0);
            $table->timestamps();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->unsignedTinyInteger('discount_percent')->nullable()->after('return_policy_note');
            $table->timestamp('discount_starts_at')->nullable()->after('discount_percent');
            $table->timestamp('discount_ends_at')->nullable()->after('discount_starts_at');
            $table->foreignId('promo_event_id')->nullable()->after('discount_ends_at')->constrained('promo_events')->nullOnDelete();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('last_seen_at')->nullable()->after('remember_token');
        });

        Schema::create('chat_conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('store_id')->nullable()->constrained('stores')->cascadeOnDelete();
            $table->foreignId('assigned_moderator_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('conversation_type', 30)->default('buyer_seller'); // buyer_seller, support_moderator
            $table->string('subject')->nullable();
            $table->string('status', 20)->default('open'); // open, resolved
            $table->text('last_message_preview')->nullable();
            $table->timestamp('last_message_at')->nullable();
            $table->timestamp('user_typing_until')->nullable();
            $table->timestamp('peer_typing_until')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'conversation_type']);
            $table->index(['store_id', 'last_message_at']);
        });

        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('chat_conversations')->cascadeOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->string('sender_role', 30)->default('buyer'); // buyer, seller, moderator
            $table->text('body');
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['conversation_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_messages');
        Schema::dropIfExists('chat_conversations');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('last_seen_at');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('promo_event_id');
            $table->dropColumn(['discount_percent', 'discount_starts_at', 'discount_ends_at']);
        });

        Schema::dropIfExists('seller_ads');
        Schema::dropIfExists('banners');
        Schema::dropIfExists('promo_events');
    }
};
