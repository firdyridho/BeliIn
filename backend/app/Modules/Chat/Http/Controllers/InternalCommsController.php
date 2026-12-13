<?php

namespace App\Modules\Chat\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Chat\Models\ChatConversation;
use App\Modules\Chat\Models\ChatMessage;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class InternalCommsController extends Controller
{
    use ApiResponse;

    private const ALLOWED_TARGETS = [
        'admin' => ['seller', 'finance', 'moderator', 'anterin_operator', 'courier'],
        'moderator' => ['buyer', 'finance', 'seller', 'admin'],
        'finance' => ['seller', 'moderator', 'admin'],
        'seller' => ['admin', 'moderator', 'finance'],
        'anterin_operator' => ['admin', 'moderator', 'finance'],
        'courier' => ['admin', 'moderator', 'finance'],
    ];

    private const ROLE_LABELS = [
        'admin' => 'Admin Platform',
        'moderator' => 'Moderator',
        'finance' => 'Finance & Akuntansi',
        'seller' => 'Seller / Toko',
        'buyer' => 'Pembeli',
        'anterin_operator' => 'Operator AnterIn',
        'courier' => 'Kurir AnterIn',
    ];

    private function resolveActorRole(User $user): string
    {
        foreach (['admin', 'moderator', 'finance', 'anterin_operator', 'courier', 'seller', 'buyer'] as $role) {
            if ($user->hasRole($role)) {
                return $role;
            }
        }

        return 'buyer';
    }

    private function allowedTargetRolesFor(User $user): array
    {
        $roles = $user->roles()->pluck('slug')->all();
        $allowed = [];
        foreach ($roles as $role) {
            foreach (self::ALLOWED_TARGETS[$role] ?? [] as $target) {
                $allowed[] = $target;
            }
        }

        return array_values(array_unique($allowed));
    }

    private function canAccessThread(User $user, ChatConversation $conv): bool
    {
        return $conv->conversation_type === 'internal_notice'
            && ($conv->user_id === $user->id || $conv->recipient_user_id === $user->id);
    }

    private function serializeThread(ChatConversation $conv, User $viewer): array
    {
        $isSender = $conv->user_id === $viewer->id;
        $peer = $isSender ? $conv->recipient : $conv->user;
        $peerOnline = $peer?->last_seen_at !== null && Carbon::parse($peer->last_seen_at)->gt(now()->subSeconds(30));

        $unreadCount = $conv->messages()
            ->where('sender_id', '!=', $viewer->id)
            ->whereNull('read_at')
            ->count();

        return [
            'id' => $conv->id,
            'subject' => $conv->subject ?: 'Pesan Internal',
            'sender_id' => $conv->user_id,
            'sender_name' => $conv->user?->name,
            'sender_role' => $conv->sender_role,
            'recipient_id' => $conv->recipient_user_id,
            'recipient_name' => $conv->recipient?->name,
            'target_role' => $conv->target_role,
            'allow_reply' => (bool) $conv->allow_reply,
            'can_reply' => (bool) $conv->allow_reply || $isSender,
            'peer_name' => $peer?->name ?? 'Pengguna',
            'peer_role_label' => self::ROLE_LABELS[$isSender ? ($conv->target_role ?? '') : ($conv->sender_role ?? '')] ?? 'Staf',
            'peer_online' => $peerOnline,
            'unread_count' => $unreadCount,
            'last_message_preview' => $conv->last_message_preview,
            'last_message_at' => $conv->last_message_at?->toISOString(),
        ];
    }

    public function recipients(Request $request)
    {
        $user = $request->user();
        $allowedRoles = $this->allowedTargetRolesFor($user);

        $groups = collect($allowedRoles)->map(function ($roleSlug) use ($user) {
            $users = User::whereHas('roles', fn ($q) => $q->where('slug', $roleSlug))
                ->where('id', '!=', $user->id)
                ->with('seller.store:id,seller_id,name')
                ->orderBy('name')
                ->limit(100)
                ->get(['id', 'name', 'email', 'last_seen_at'])
                ->map(fn ($u) => [
                    'id' => $u->id,
                    'name' => $u->seller?->store ? "{$u->name} ({$u->seller->store->name})" : $u->name,
                    'email' => $u->email,
                ]);

            return [
                'role' => $roleSlug,
                'label' => self::ROLE_LABELS[$roleSlug] ?? $roleSlug,
                'users' => $users,
            ];
        })->values();

        return $this->successResponse([
            'actor_role' => $this->resolveActorRole($user),
            'allowed_roles' => $groups,
        ]);
    }

    public function threads(Request $request)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $threads = ChatConversation::with(['user:id,name,last_seen_at', 'recipient:id,name,last_seen_at'])
            ->where('conversation_type', 'internal_notice')
            ->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('recipient_user_id', $user->id))
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($t) => $this->serializeThread($t, $user));

        return $this->successResponse($threads);
    }

    public function send(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'target_role' => ['required', 'string'],
            'recipient_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'broadcast' => ['nullable', 'boolean'],
            'subject' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:2000'],
            'allow_reply' => ['required', 'boolean'],
        ]);

        $allowedRoles = $this->allowedTargetRolesFor($user);
        if (! in_array($data['target_role'], $allowedRoles, true)) {
            return $this->errorResponse('Role Anda tidak diizinkan mengirim pesan ke role tujuan ini.', 403);
        }

        $senderRole = $this->resolveActorRole($user);
        $isBroadcast = (bool) ($data['broadcast'] ?? false);

        if ($isBroadcast) {
            $recipients = User::whereHas('roles', fn ($q) => $q->where('slug', $data['target_role']))
                ->where('id', '!=', $user->id)
                ->get();
        } else {
            if (empty($data['recipient_user_id'])) {
                return $this->errorResponse('Pilih penerima atau aktifkan mode broadcast.', 422);
            }
            $recipient = User::where('id', $data['recipient_user_id'])
                ->whereHas('roles', fn ($q) => $q->where('slug', $data['target_role']))
                ->first();
            if (! $recipient) {
                return $this->errorResponse('Penerima tidak sesuai dengan role tujuan.', 422);
            }
            $recipients = collect([$recipient]);
        }

        if ($recipients->isEmpty()) {
            return $this->errorResponse('Tidak ada pengguna pada role tujuan.', 422);
        }

        $createdThreads = [];
        foreach ($recipients as $recipient) {
            $conv = ChatConversation::create([
                'user_id' => $user->id,
                'recipient_user_id' => $recipient->id,
                'conversation_type' => 'internal_notice',
                'sender_role' => $senderRole,
                'target_role' => $data['target_role'],
                'subject' => trim($data['subject']),
                'status' => 'open',
                'allow_reply' => (bool) $data['allow_reply'],
                'last_message_preview' => mb_substr(trim($data['body']), 0, 120),
                'last_message_at' => now(),
            ]);

            $isOnline = $recipient->last_seen_at !== null && Carbon::parse($recipient->last_seen_at)->gt(now()->subSeconds(30));

            ChatMessage::create([
                'conversation_id' => $conv->id,
                'sender_id' => $user->id,
                'sender_role' => $senderRole,
                'body' => trim($data['body']),
                'delivered_at' => $isOnline ? now() : null,
            ]);

            UserNotification::notify(
                $recipient->id,
                ($data['allow_reply'] ? 'Pesan Baru: ' : 'Pengumuman: ').trim($data['subject']),
                mb_substr(trim($data['body']), 0, 110),
                $data['target_role'] === 'buyer' ? '/chat' : "/{$data['target_role']}",
                'internal_notice'
            );

            $createdThreads[] = $this->serializeThread($conv->load(['user', 'recipient']), $user);
        }

        return $this->successResponse([
            'sent_count' => count($createdThreads),
            'threads' => $createdThreads,
        ], count($createdThreads).' pesan internal berhasil dikirim.', 201);
    }

    public function showThread(Request $request, int $id)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $conv = ChatConversation::with(['user:id,name,last_seen_at', 'recipient:id,name,last_seen_at'])->findOrFail($id);
        if (! $this->canAccessThread($user, $conv)) {
            return $this->errorResponse('Akses ditolak.', 403);
        }

        $now = now();
        ChatMessage::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => $now]);

        ChatMessage::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => $now]);

        $messages = $conv->messages()->with('sender:id,name')->get()->map(fn ($m) => [
            'id' => $m->id,
            'sender_id' => $m->sender_id,
            'sender_name' => $m->sender?->name,
            'sender_role' => $m->sender_role,
            'body' => $m->body,
            'delivery_status' => $m->deliveryStatus(),
            'created_at' => $m->created_at?->toISOString(),
        ]);

        return $this->successResponse([
            'thread' => $this->serializeThread($conv, $user),
            'messages' => $messages,
        ]);
    }

    public function reply(Request $request, int $id)
    {
        $user = $request->user();
        $conv = ChatConversation::with(['user', 'recipient'])->findOrFail($id);

        if (! $this->canAccessThread($user, $conv)) {
            return $this->errorResponse('Akses ditolak.', 403);
        }

        if (! $conv->allow_reply && $conv->user_id !== $user->id) {
            return $this->errorResponse('Pesan ini bersifat satu arah (notifikasi/pengumuman) dan tidak dapat dibalas.', 403);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $senderRole = $this->resolveActorRole($user);
        $peer = $conv->user_id === $user->id ? $conv->recipient : $conv->user;
        $isPeerOnline = $peer?->last_seen_at !== null && Carbon::parse($peer->last_seen_at)->gt(now()->subSeconds(30));

        $msg = ChatMessage::create([
            'conversation_id' => $conv->id,
            'sender_id' => $user->id,
            'sender_role' => $senderRole,
            'body' => trim($data['body']),
            'delivered_at' => $isPeerOnline ? now() : null,
        ]);

        $conv->update([
            'last_message_preview' => mb_substr(trim($data['body']), 0, 120),
            'last_message_at' => now(),
        ]);

        if ($peer) {
            UserNotification::notify(
                $peer->id,
                "Balasan: {$conv->subject}",
                mb_substr(trim($data['body']), 0, 110),
                '/',
                'internal_notice'
            );
        }

        return $this->successResponse([
            'id' => $msg->id,
            'sender_id' => $msg->sender_id,
            'sender_name' => $user->name,
            'sender_role' => $msg->sender_role,
            'body' => $msg->body,
            'delivery_status' => $msg->deliveryStatus(),
            'created_at' => $msg->created_at?->toISOString(),
        ], 'Balasan terkirim.', 201);
    }
}
