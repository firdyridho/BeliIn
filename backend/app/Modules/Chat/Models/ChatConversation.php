<?php

namespace App\Modules\Chat\Models;

use App\Models\User;
use App\Modules\Seller\Models\Store;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ChatConversation extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'store_id',
        'assigned_moderator_id',
        'recipient_user_id',
        'conversation_type',
        'sender_role',
        'target_role',
        'subject',
        'status',
        'allow_reply',
        'last_message_preview',
        'last_message_at',
        'user_typing_until',
        'peer_typing_until',
    ];

    protected function casts(): array
    {
        return [
            'allow_reply' => 'boolean',
            'last_message_at' => 'datetime',
            'user_typing_until' => 'datetime',
            'peer_typing_until' => 'datetime',
        ];
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_user_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function assignedModerator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_moderator_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ChatMessage::class, 'conversation_id')->orderBy('id');
    }
}
