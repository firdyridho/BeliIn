<?php

namespace App\Modules\Auth\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\UserNotification;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $items = UserNotification::where('user_id', $userId)
            ->latest()
            ->limit(25)
            ->get();

        $unreadCount = UserNotification::where('user_id', $userId)
            ->whereNull('read_at')
            ->count();

        return $this->successResponse([
            'unread_count' => $unreadCount,
            'notifications' => $items->map(fn (UserNotification $n) => [
                'id' => $n->id,
                'type' => $n->type,
                'title' => $n->title,
                'message' => $n->message,
                'link' => $n->link,
                'is_read' => $n->read_at !== null,
                'read_at' => $n->read_at?->toISOString(),
                'created_at' => $n->created_at?->toISOString(),
            ]),
        ], 'Notifications retrieved');
    }

    public function markRead(Request $request, int $id): JsonResponse
    {
        $notif = UserNotification::where('user_id', $request->user()->id)->findOrFail($id);
        if (! $notif->read_at) {
            $notif->update(['read_at' => now()]);
        }

        return $this->successResponse(['id' => $notif->id, 'is_read' => true], 'Notifikasi ditandai terbaca');
    }

    public function markAllRead(Request $request): JsonResponse
    {
        UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return $this->successResponse(null, 'Semua notifikasi ditandai terbaca');
    }
}
