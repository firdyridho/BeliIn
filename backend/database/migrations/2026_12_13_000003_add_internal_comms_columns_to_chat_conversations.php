<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chat_conversations', function (Blueprint $table) {
            $table->foreignId('recipient_user_id')->nullable()->after('assigned_moderator_id')->constrained('users')->nullOnDelete();
            $table->string('sender_role', 30)->nullable()->after('conversation_type');
            $table->string('target_role', 30)->nullable()->after('sender_role');
            $table->boolean('allow_reply')->default(true)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('chat_conversations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('recipient_user_id');
            $table->dropColumn(['sender_role', 'target_role', 'allow_reply']);
        });
    }
};
