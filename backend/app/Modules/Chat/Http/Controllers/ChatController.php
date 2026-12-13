<?php

namespace App\Modules\Chat\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponse;
use App\Models\User;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Catalog\Models\Product;
use App\Modules\Chat\Models\ChatConversation;
use App\Modules\Chat\Models\ChatMessage;
use App\Modules\Seller\Models\Store;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    use ApiResponse;
    private function isModeratorOrAdmin(User $user): bool
    {
        return $user->hasRole('moderator') || $user->hasRole('admin');
    }

    private function canAccessConversation(User $user, ChatConversation $conv): bool
    {
        if ($conv->user_id === $user->id) {
            return true;
        }
        if ($conv->conversation_type === 'buyer_seller' && $conv->store && $user->seller && $conv->store->seller_id === $user->seller->id) {
            return true;
        }
        if ($conv->conversation_type === 'support_moderator' && $this->isModeratorOrAdmin($user)) {
            return true;
        }

        return false;
    }

    private function resolveSenderRole(User $user, ChatConversation $conv): string
    {
        if ($conv->conversation_type === 'support_moderator' && $this->isModeratorOrAdmin($user) && $conv->user_id !== $user->id) {
            return 'moderator';
        }
        if ($conv->conversation_type === 'buyer_seller' && $conv->store && $user->seller && $conv->store->seller_id === $user->seller->id) {
            return 'seller';
        }

        return 'buyer';
    }

    private function markIncomingDeliveredForUser(User $user): void
    {
        $now = now();
        $storeId = $user->seller?->store?->id;
        $isMod = $this->isModeratorOrAdmin($user);

        $convIds = ChatConversation::query()
            ->where('user_id', $user->id)
            ->when($storeId, fn ($q) => $q->orWhere('store_id', $storeId))
            ->when($isMod, fn ($q) => $q->orWhere('conversation_type', 'support_moderator'))
            ->pluck('id');

        if ($convIds->isNotEmpty()) {
            ChatMessage::whereIn('conversation_id', $convIds)
                ->where('sender_id', '!=', $user->id)
                ->whereNull('delivered_at')
                ->update(['delivered_at' => $now]);
        }
    }

    private function serializeMessage(ChatMessage $msg): array
    {
        return [
            'id' => $msg->id,
            'conversation_id' => $msg->conversation_id,
            'sender_id' => $msg->sender_id,
            'sender_name' => $msg->sender?->name,
            'sender_role' => $msg->sender_role,
            'body' => $msg->body,
            'product' => $msg->product ? [
                'id' => $msg->product->id,
                'name' => $msg->product->name,
                'slug' => $msg->product->slug,
                'price' => $msg->product->variants?->first()?->effectivePriceAmount(),
                'image' => $msg->product->images?->first()?->file_path,
            ] : null,
            'delivery_status' => $msg->deliveryStatus(),
            'delivered_at' => $msg->delivered_at?->toISOString(),
            'read_at' => $msg->read_at?->toISOString(),
            'created_at' => $msg->created_at?->toISOString(),
        ];
    }

    private function serializeConversation(ChatConversation $conv, User $viewer): array
    {
        $isInitiator = $conv->user_id === $viewer->id;
        $peerTypingUntil = $isInitiator ? $conv->peer_typing_until : $conv->user_typing_until;
        $peerIsTyping = $peerTypingUntil !== null && $peerTypingUntil->isFuture();

        $peerUser = null;
        if ($conv->conversation_type === 'buyer_seller') {
            $peerUser = $isInitiator ? $conv->store?->seller?->user : $conv->user;
        } else {
            $peerUser = $isInitiator ? $conv->assignedModerator : $conv->user;
        }
        $peerOnline = $peerUser?->last_seen_at !== null && \Illuminate\Support\Carbon::parse($peerUser->last_seen_at)->gt(now()->subSeconds(30));

        $unreadCount = $conv->messages()
            ->where('sender_id', '!=', $viewer->id)
            ->whereNull('read_at')
            ->count();

        return [
            'id' => $conv->id,
            'conversation_type' => $conv->conversation_type,
            'subject' => $conv->subject,
            'status' => $conv->status,
            'store_id' => $conv->store_id,
            'store_name' => $conv->store?->name,
            'store_slug' => $conv->store?->slug,
            'store_logo' => $conv->store?->logo_path,
            'user_id' => $conv->user_id,
            'user_name' => $conv->user?->name,
            'assigned_moderator_id' => $conv->assigned_moderator_id,
            'assigned_moderator_name' => $conv->assignedModerator?->name,
            'peer_name' => $conv->conversation_type === 'buyer_seller'
                ? ($isInitiator ? ($conv->store?->name ?? 'Penjual') : ($conv->user?->name ?? 'Pembeli'))
                : ($isInitiator ? ($conv->assignedModerator?->name ?? 'Moderator Help Center') : ($conv->user?->name ?? 'Pengguna')),
            'peer_online' => $peerOnline,
            'peer_is_typing' => $peerIsTyping,
            'unread_count' => $unreadCount,
            'last_message_preview' => $conv->last_message_preview,
            'last_message_at' => $conv->last_message_at?->toISOString(),
        ];
    }

    public function pulse(Request $request)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $this->markIncomingDeliveredForUser($user);

        $storeId = $user->seller?->store?->id;
        $isMod = $this->isModeratorOrAdmin($user);

        $convIds = ChatConversation::query()
            ->where('user_id', $user->id)
            ->when($storeId, fn ($q) => $q->orWhere('store_id', $storeId))
            ->when($isMod, fn ($q) => $q->orWhere('conversation_type', 'support_moderator'))
            ->pluck('id');

        $unreadChatCount = $convIds->isNotEmpty()
            ? ChatMessage::whereIn('conversation_id', $convIds)
                ->where('sender_id', '!=', $user->id)
                ->whereNull('read_at')
                ->count()
            : 0;

        $unreadNotifCount = UserNotification::where('user_id', $user->id)->whereNull('read_at')->count();

        return $this->successResponse([
            'unread_chat_count' => $unreadChatCount,
            'unread_notifications_count' => $unreadNotifCount,
            'server_time' => now()->toISOString(),
        ]);
    }

    public function conversations(Request $request)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();
        $this->markIncomingDeliveredForUser($user);

        $scope = $request->query('scope', 'all'); // all, buyer, seller, moderator
        $storeId = $user->seller?->store?->id;
        $isMod = $this->isModeratorOrAdmin($user);

        $query = ChatConversation::query()
            ->with(['user', 'store.seller.user', 'assignedModerator'])
            ->orderByDesc('last_message_at')
            ->orderByDesc('id');

        if ($scope === 'seller' && $storeId) {
            $query->where('conversation_type', 'buyer_seller')->where('store_id', $storeId);
        } elseif ($scope === 'moderator' && $isMod) {
            $query->where('conversation_type', 'support_moderator');
        } else {
            $query->where(function ($q) use ($user, $storeId, $isMod) {
                $q->where('user_id', $user->id);
                if ($storeId) {
                    $q->orWhere('store_id', $storeId);
                }
                if ($isMod) {
                    $q->orWhere('conversation_type', 'support_moderator');
                }
            });
        }

        $conversations = $query->get()->map(fn ($c) => $this->serializeConversation($c, $user));

        return $this->successResponse($conversations);
    }

    public function startOrGetConversation(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'conversation_type' => ['required', 'in:buyer_seller,support_moderator'],
            'store_id' => ['nullable', 'integer', 'exists:stores,id'],
            'subject' => ['nullable', 'string', 'max:160'],
        ]);

        if ($data['conversation_type'] === 'buyer_seller') {
            if (empty($data['store_id'])) {
                return $this->errorResponse('store_id wajib diisi untuk chat penjual.', 422);
            }
            $store = Store::findOrFail($data['store_id']);
            $conv = ChatConversation::firstOrCreate(
                [
                    'user_id' => $user->id,
                    'store_id' => $store->id,
                    'conversation_type' => 'buyer_seller',
                ],
                [
                    'subject' => "Chat dengan {$store->name}",
                    'status' => 'open',
                    'last_message_at' => now(),
                ]
            );
        } else {
            $conv = ChatConversation::where('user_id', $user->id)
                ->where('conversation_type', 'support_moderator')
                ->where('status', 'open')
                ->latest('id')
                ->first();

            if (! $conv) {
                $conv = ChatConversation::create([
                    'user_id' => $user->id,
                    'conversation_type' => 'support_moderator',
                    'subject' => $data['subject'] ?: 'Bantuan Help Center',
                    'status' => 'open',
                    'last_message_at' => now(),
                ]);
            }
        }

        $conv->load(['user', 'store.seller.user', 'assignedModerator']);

        return $this->successResponse($this->serializeConversation($conv, $user));
    }

    public function showConversation(Request $request, int $id)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $conv = ChatConversation::with(['user', 'store.seller.user', 'assignedModerator'])->findOrFail($id);
        if (! $this->canAccessConversation($user, $conv)) {
            return $this->errorResponse('Anda tidak memiliki akses ke percakapan ini.', 403);
        }

        // Automatically mark incoming messages as delivered & read (centang 2 biru!)
        $now = now();
        ChatMessage::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => $now]);

        ChatMessage::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => $now]);

        $messages = $conv->messages()
            ->with(['sender:id,name', 'product.images', 'product.variants'])
            ->get()
            ->map(fn ($m) => $this->serializeMessage($m));

        return $this->successResponse([
            'conversation' => $this->serializeConversation($conv->fresh(['user', 'store.seller.user', 'assignedModerator']), $user),
            'messages' => $messages,
        ]);
    }

    public function sendMessage(Request $request, int $id)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $conv = ChatConversation::with(['user', 'store.seller.user', 'assignedModerator'])->findOrFail($id);
        if (! $this->canAccessConversation($user, $conv)) {
            return $this->errorResponse('Anda tidak memiliki akses ke percakapan ini.', 403);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
        ]);

        $senderRole = $this->resolveSenderRole($user, $conv);

        if ($senderRole === 'moderator' && ! $conv->assigned_moderator_id) {
            $conv->assigned_moderator_id = $user->id;
        }

        // Determine if recipient is currently online (within last 30s) -> auto centang 2 (delivered)
        $recipientUser = null;
        if ($conv->conversation_type === 'buyer_seller') {
            $recipientUser = $senderRole === 'buyer' ? $conv->store?->seller?->user : $conv->user;
        } else {
            $recipientUser = $senderRole === 'moderator' ? $conv->user : $conv->assignedModerator;
        }
        $isRecipientOnline = $recipientUser?->last_seen_at !== null && \Illuminate\Support\Carbon::parse($recipientUser->last_seen_at)->gt(now()->subSeconds(30));

        $msg = ChatMessage::create([
            'conversation_id' => $conv->id,
            'sender_id' => $user->id,
            'sender_role' => $senderRole,
            'body' => trim($data['body']),
            'product_id' => $data['product_id'] ?? null,
            'delivered_at' => $isRecipientOnline ? now() : null,
            'read_at' => null,
        ]);

        $conv->update([
            'last_message_preview' => mb_substr(trim($data['body']), 0, 120),
            'last_message_at' => now(),
            'user_typing_until' => $conv->user_id === $user->id ? null : $conv->user_typing_until,
            'peer_typing_until' => $conv->user_id !== $user->id ? null : $conv->peer_typing_until,
        ]);

        if ($recipientUser && $recipientUser->id !== $user->id) {
            UserNotification::notify(
                $recipientUser->id,
                $senderRole === 'moderator' ? 'Balasan Help Center Moderator' : "Pesan Baru dari {$user->name}",
                mb_substr(trim($data['body']), 0, 100),
                $senderRole === 'buyer' && $conv->store_id ? '/seller/dashboard' : '/chat',
                'chat'
            );
        }

        $msg->load(['sender:id,name', 'product.images', 'product.variants']);

        return $this->successResponse($this->serializeMessage($msg), 'Pesan terkirim.', 201);
    }

    public function setTyping(Request $request, int $id)
    {
        $user = $request->user();
        $user->forceFill(['last_seen_at' => now()])->save();

        $conv = ChatConversation::with('store')->findOrFail($id);
        if (! $this->canAccessConversation($user, $conv)) {
            return $this->errorResponse('Akses ditolak.', 403);
        }

        $isTyping = $request->boolean('is_typing', true);
        $until = $isTyping ? now()->addSeconds(4) : null;

        if ($conv->user_id === $user->id) {
            $conv->update(['user_typing_until' => $until]);
        } else {
            $conv->update(['peer_typing_until' => $until]);
        }

        return $this->successResponse(['is_typing' => $isTyping]);
    }

    public function markRead(Request $request, int $id)
    {
        $user = $request->user();
        $conv = ChatConversation::with('store')->findOrFail($id);
        if (! $this->canAccessConversation($user, $conv)) {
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

        return $this->successResponse(['read_at' => $now->toISOString()]);
    }
}
