<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductReview;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\ReturnPolicy;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Seller\Http\Resources\SellerResource;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\SellerPayout;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Models\AnterinTariffProposal;
use App\Modules\Shipping\Models\Shipment;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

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

    public function createUser(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', 'string', Rule::in(['admin', 'finance', 'moderator', 'anterin_operator', 'courier', 'seller'])],
            'store_name' => ['nullable', 'string', 'max:255'],
        ]);

        if ($validated['role'] === 'seller' && empty(trim((string) ($validated['store_name'] ?? '')))) {
            return $this->errorResponse('Nama toko wajib diisi saat membuat akun Seller secara langsung.', 422);
        }

        $role = Role::where('slug', $validated['role'])->firstOrFail();

        $user = DB::transaction(function () use ($validated, $role) {
            $user = User::create([
                'name' => trim($validated['name']),
                'email' => strtolower(trim($validated['email'])),
                'phone' => isset($validated['phone']) ? trim($validated['phone']) : null,
                'password' => Hash::make($validated['password']),
                'status' => 'active',
                'email_verified_at' => now(),
            ]);

            $user->roles()->attach($role->id);

            if ($validated['role'] === 'seller') {
                $seller = Seller::create([
                    'user_id' => $user->id,
                    'status' => 'verified',
                    'verified_at' => now(),
                ]);

                $storeName = trim((string) $validated['store_name']);
                Store::create([
                    'seller_id' => $seller->id,
                    'name' => $storeName,
                    'slug' => Str::slug($storeName).'-'.Str::random(5),
                    'city' => 'Jakarta Selatan',
                    'province' => 'DKI Jakarta',
                    'status' => 'active',
                ]);
            }

            return $user->load('roles');
        });

        return $this->successResponse([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'status' => $user->status,
            'roles' => $user->roles->pluck('slug')->values(),
            'created_at' => $user->created_at?->toISOString(),
        ], 'Akun role khusus berhasil dibuat oleh Admin.', 201);
    }

    public function updateUserRoles(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,slug'],
        ]);

        $user = User::with('roles')->findOrFail($id);
        $currentRoles = $user->roles->pluck('slug')->all();
        $internalRoles = ['admin', 'finance', 'moderator', 'anterin_operator', 'courier'];
        $hasInternalRole = ! empty(array_intersect($currentRoles, $internalRoles));
        $assigningInternalRole = ! empty(array_intersect($validated['roles'], $internalRoles));

        if (in_array('buyer', $currentRoles, true) && ! $hasInternalRole && $assigningInternalRole) {
            return $this->errorResponse(
                'Akun pembeli tidak dapat diangkat menjadi tim internal. Buat akun baru melalui menu Tambah Akun Role Khusus.',
                422,
                null,
                'BUYER_ROLE_PROMOTION_FORBIDDEN'
            );
        }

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

    public function monitoring(): JsonResponse
    {
        $paidTotal = (int) Order::whereIn('order_status', ['processing', 'completed'])->sum('total_amount');
        $walkInRevenue = (int) Shipment::where('shipment_type', 'walk_in')
            ->where('walk_in_payment_status', 'paid')
            ->sum('shipping_cost_amount');
        $payoutsTotal = (int) SellerPayout::where('status', 'completed')->sum('net_amount');
        $refundsTotal = (int) ReturnRequest::where('status', 'refunded')->sum('refund_amount');

        return $this->successResponse([
            'finance' => [
                'net_platform_cash' => max(0, $paidTotal + $walkInRevenue - $payoutsTotal - $refundsTotal),
                'pending_payouts_count' => SellerPayout::where('status', 'pending')->count(),
                'pending_returns_count' => ReturnRequest::where('status', 'seller_approved')->count(),
                'pending_refund_amount' => (int) ReturnRequest::where('status', 'seller_approved')->sum('refund_amount'),
                'pending_tariff_proposals' => AnterinTariffProposal::where('status', 'pending')->count(),
                'walk_in_shipping_revenue' => $walkInRevenue,
            ],
            'logistics' => [
                'total_shipments' => Shipment::count(),
                'walk_in_count' => Shipment::where('shipment_type', 'walk_in')->count(),
                'pending_pickup' => Shipment::where('status', 'pending_pickup')->count(),
                'in_transit' => Shipment::whereIn('status', ['picked_up', 'in_transit', 'out_for_delivery'])->count(),
                'delivered' => Shipment::where('status', 'delivered')->count(),
            ],
            'moderation' => [
                'requested_returns' => ReturnRequest::where('status', 'requested')->count(),
                'moderator_approved_returns' => ReturnRequest::where('status', 'moderator_approved')->count(),
                'seller_rejected_returns' => ReturnRequest::where('status', 'seller_rejected')->count(),
                'archived_products' => Product::where('status', 'archived')->count(),
                'hidden_reviews' => ProductReview::where('status', 'hidden')->count(),
            ],
            'return_policy' => ReturnPolicy::active()->toApiArray(),
            'recent_returns' => ReturnRequest::with(['buyer:id,name', 'store:id,name', 'order:id,order_number'])
                ->latest()
                ->limit(8)
                ->get()
                ->map(fn (ReturnRequest $r) => [
                    'id' => $r->id,
                    'return_number' => $r->return_number,
                    'order_number' => $r->order?->order_number,
                    'buyer_name' => $r->buyer?->name ?? '-',
                    'store_name' => $r->store?->name ?? '-',
                    'status' => $r->status,
                    'refund_amount' => (int) $r->refund_amount,
                    'created_at' => $r->created_at?->toISOString(),
                ]),
            'recent_shipments' => Shipment::with(['courier:id,name', 'service:id,service_name'])
                ->latest()
                ->limit(8)
                ->get()
                ->map(fn (Shipment $s) => [
                    'id' => $s->id,
                    'tracking_number' => $s->tracking_number,
                    'shipment_type' => $s->shipment_type ?? 'marketplace',
                    'status' => $s->status,
                    'courier_name' => $s->courier?->name ?? 'Belum ditugaskan',
                    'service_name' => $s->service?->service_name ?? '-',
                    'shipping_cost' => (int) $s->shipping_cost_amount,
                    'created_at' => $s->created_at?->toISOString(),
                ]),
            'recent_ledger' => FinancialLedgerEntry::latest('id')
                ->limit(8)
                ->get()
                ->map(fn (FinancialLedgerEntry $e) => [
                    'id' => $e->id,
                    'entry_type' => $e->entry_type,
                    'direction' => $e->direction,
                    'amount' => (int) $e->amount,
                    'idempotency_key' => $e->idempotency_key,
                    'created_at' => $e->created_at?->toISOString(),
                ]),
        ], 'Cross-module platform monitoring retrieved');
    }
}
