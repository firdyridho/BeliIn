<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Seller\Http\Resources\SellerResource;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    use ApiResponse;

    public function overview(): JsonResponse
    {
        $totalUsers = User::count();
        $activeStores = Store::where('status', 'active')->count();
        $pendingSellers = Seller::where('status', 'pending')->count();
        $totalProducts = Product::count();
        $totalCategories = Category::count();
        $totalOrders = Order::count();

        $totalGmv = (int) Order::whereIn('order_status', ['processing', 'completed'])->sum('total_amount');
        $commissionService = app(CommissionService::class);
        $estimatedCommission = (int) SellerOrder::whereHas('order', fn ($q) => $q->whereIn('order_status', ['processing', 'completed']))
            ->get()
            ->sum(fn (SellerOrder $so) => $commissionService->computeSellerOrderCommission($so));

        $pendingApplications = Seller::with(['user', 'store', 'verifications'])
            ->where('status', 'pending')
            ->latest()
            ->limit(10)
            ->get();

        $recentOrders = Order::with(['buyer', 'payment'])
            ->withCount('sellerOrders')
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'buyer_name' => $order->buyer?->name ?? 'Pembeli',
                'buyer_email' => $order->buyer?->email,
                'seller_orders_count' => (int) $order->seller_orders_count,
                'total_amount' => (int) $order->total_amount,
                'order_status' => $order->order_status,
                'payment_status' => $order->payment?->status ?? 'pending',
                'created_at' => $order->created_at?->toISOString(),
            ]);

        return $this->successResponse([
            'summary' => [
                'total_users' => $totalUsers,
                'active_stores' => $activeStores,
                'pending_sellers' => $pendingSellers,
                'total_products' => $totalProducts,
                'total_categories' => $totalCategories,
                'total_orders' => $totalOrders,
                'total_gmv' => $totalGmv,
                'estimated_commission' => $estimatedCommission,
            ],
            'pending_applications' => SellerResource::collection($pendingApplications),
            'recent_orders' => $recentOrders,
        ], 'Admin overview retrieved');
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::with('roles')->latest();

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($roleSlug = $request->input('role')) {
            $query->whereHas('roles', fn ($q) => $q->where('slug', $roleSlug));
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $users = $query->paginate(20);
        $availableRoles = Role::orderBy('name')->get(['id', 'name', 'slug', 'description']);

        return $this->successResponse([
            'users' => $users->getCollection()->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'status' => $u->status,
                'roles' => $u->roles->pluck('slug')->values(),
                'created_at' => $u->created_at?->toISOString(),
            ]),
            'available_roles' => $availableRoles,
        ], 'Users retrieved', 200, [
            'current_page' => $users->currentPage(),
            'total' => $users->total(),
            'per_page' => $users->perPage(),
            'last_page' => $users->lastPage(),
        ]);
    }

    public function updateUserStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:active,suspended'],
        ]);

        if ($request->user()->id === $id && $validated['status'] === 'suspended') {
            return $this->errorResponse('Anda tidak dapat menonaktifkan akun Anda sendiri.', 422);
        }

        $user = User::with('roles')->findOrFail($id);
        $user->update(['status' => $validated['status']]);

        return $this->successResponse([
            'id' => $user->id,
            'status' => $user->status,
        ], 'Status akun diperbarui');
    }

    public function updateUserRoles(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,slug'],
        ]);

        $user = User::with('roles')->findOrFail($id);

        if ($request->user()->id === $id && ! in_array('admin', $validated['roles'], true)) {
            return $this->errorResponse('Anda tidak dapat mencabut role admin dari akun Anda sendiri.', 422);
        }

        $roleIds = Role::whereIn('slug', $validated['roles'])->pluck('id')->all();
        $user->roles()->sync($roleIds);
        $user->load('roles');

        return $this->successResponse([
            'id' => $user->id,
            'roles' => $user->roles->pluck('slug')->values(),
        ], 'Role pengguna berhasil diperbarui');
    }

    public function orders(Request $request): JsonResponse
    {
        $query = Order::with(['buyer', 'payment'])
            ->withCount('sellerOrders')
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('order_status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('order_number', 'like', "%{$search}%")
                    ->orWhereHas('buyer', fn ($bq) => $bq->where('name', 'like', "%{$search}%"));
            });
        }

        $orders = $query->paginate(20);

        return $this->successResponse(
            $orders->getCollection()->map(fn (Order $order) => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'buyer_name' => $order->buyer?->name ?? 'Pembeli',
                'buyer_email' => $order->buyer?->email,
                'seller_orders_count' => (int) $order->seller_orders_count,
                'subtotal_amount' => (int) $order->subtotal_amount,
                'shipping_amount' => (int) $order->shipping_amount,
                'service_fee_amount' => (int) $order->service_fee_amount,
                'total_amount' => (int) $order->total_amount,
                'order_status' => $order->order_status,
                'payment_status' => $order->payment?->status ?? 'pending',
                'created_at' => $order->created_at?->toISOString(),
            ]),
            'Admin orders retrieved',
            200,
            [
                'current_page' => $orders->currentPage(),
                'total' => $orders->total(),
                'per_page' => $orders->perPage(),
                'last_page' => $orders->lastPage(),
            ]
        );
    }
}
