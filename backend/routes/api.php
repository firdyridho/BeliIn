<?php

use App\Modules\Admin\Http\Controllers\AdminCategoryController;
use App\Modules\Admin\Http\Controllers\AdminDashboardController;
use App\Modules\Admin\Http\Controllers\ModerationController;
use App\Modules\Auth\Http\Controllers\AddressController;
use App\Modules\Auth\Http\Controllers\AuthController;
use App\Modules\Auth\Http\Controllers\NotificationController;
use App\Modules\Catalog\Http\Controllers\MediaController;
use App\Modules\Catalog\Http\Controllers\PromotionController;
use App\Modules\Catalog\Http\Controllers\PublicCatalogController;
use App\Modules\Catalog\Http\Controllers\ReviewController;
use App\Modules\Catalog\Http\Controllers\SellerProductController;
use App\Modules\Chat\Http\Controllers\ChatController;
use App\Modules\Chat\Http\Controllers\InternalCommsController;
use App\Modules\Inventory\Http\Controllers\SellerInventoryController;
use App\Modules\Order\Http\Controllers\CartController;
use App\Modules\Order\Http\Controllers\CheckoutController;
use App\Modules\Order\Http\Controllers\OrderController;
use App\Modules\Order\Http\Controllers\ReturnRequestController;
use App\Modules\Order\Http\Controllers\VoucherController;
use App\Modules\Payment\Http\Controllers\FinanceDashboardController;
use App\Modules\Payment\Http\Controllers\FinancePolicyController;
use App\Modules\Payment\Http\Controllers\FinanceReconciliationReportController;
use App\Modules\Payment\Http\Controllers\PaymentController;
use App\Modules\Payment\Http\Controllers\PaymentWebhookController;
use App\Modules\Seller\Http\Controllers\AdminSellerReviewController;
use App\Modules\Seller\Http\Controllers\SellerApplicationController;
use App\Modules\Seller\Http\Controllers\SellerFinanceController;
use App\Modules\Seller\Http\Controllers\SellerStoreController;
use App\Modules\Shipping\Http\Controllers\LogisticsController;
use App\Modules\Shipping\Http\Controllers\ShipmentController;
use App\Modules\Shipping\Http\Controllers\ShippingRateController;
use Illuminate\Support\Facades\Route;

// Health Check
Route::get('/health', function () {
    return response()->json([
        'success' => true,
        'message' => 'BeliIn API v1 is healthy',
        'data' => [
            'app' => 'BeliIn',
            'version' => '1.0.0',
            'status' => 'ok',
        ],
    ]);
});

// Authentication Routes
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
    Route::post('/login/2fa', [AuthController::class, 'verifyTwoFactorLogin'])->middleware('throttle:15,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::put('/password', [AuthController::class, 'updatePassword']);
        Route::get('/2fa/status', [AuthController::class, 'twoFactorStatus']);
        Route::post('/2fa/setup', [AuthController::class, 'twoFactorSetup']);
        Route::post('/2fa/enable', [AuthController::class, 'twoFactorEnable']);
        Route::post('/2fa/disable', [AuthController::class, 'twoFactorDisable']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

// Public Catalog Routes
Route::get('/categories', [PublicCatalogController::class, 'categories']);
Route::get('/categories/{slug}', [PublicCatalogController::class, 'categoryBySlug']);
Route::get('/products', [PublicCatalogController::class, 'products']);
Route::get('/products/{slug}', [PublicCatalogController::class, 'productBySlug']);
Route::get('/products/{idOrSlug}/reviews', [ReviewController::class, 'productReviews']);
Route::get('/stores/{slug}', [PublicCatalogController::class, 'storeBySlug']);
Route::get('/stores/{slug}/products', [PublicCatalogController::class, 'storeProducts']);
Route::get('/vouchers', [VoucherController::class, 'publicIndex']);
Route::get('/promotions/home', [PromotionController::class, 'homeShowcase']);
Route::post('/promotions/ads/{id}/click', [PromotionController::class, 'trackAdClick']);

// Public Media Serving
Route::get('/media/{path}', [MediaController::class, 'show'])->where('path', '.*');

// Public Shipping & Tracking Routes
Route::get('/checkout/fee-policy', [CheckoutController::class, 'feePolicy']);
Route::get('/shipping/rates', [ShippingRateController::class, 'calculate']);
Route::get('/shipments/track/{trackingNumber}', [ShipmentController::class, 'track']);
Route::post('/shipments/{trackingNumber}/events', [ShipmentController::class, 'addEvent']);
Route::post('/shipments/track/{trackingNumber}/events', [ShipmentController::class, 'addEvent']);
Route::get('/return-policy', [ReturnRequestController::class, 'publicPolicy']);

// Authenticated Routes (Buyer & User)
Route::middleware('auth:sanctum')->group(function () {
    // User Addresses
    Route::apiResource('addresses', AddressController::class);
    Route::patch('/addresses/{id}/default', [AddressController::class, 'setDefault']);

    // Cart Management
    Route::get('/cart', [CartController::class, 'index']);
    Route::post('/cart/items', [CartController::class, 'addItem']);
    Route::delete('/cart/items/{id}', [CartController::class, 'removeItem']);

    // Checkout & Vouchers
    Route::post('/vouchers/validate', [VoucherController::class, 'validateCode']);
    Route::post('/checkout', [CheckoutController::class, 'checkout']);

    // Buyer Orders
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);
    Route::post('/orders/{id}/cancel', [OrderController::class, 'cancel']);

    // Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

    // Payments
    Route::post('/payments/{orderId}/initiate', [PaymentController::class, 'initiate']);
    Route::get('/payments/{idOrRef}', [PaymentController::class, 'show']);
    Route::post('/payments/{idOrRef}/sync', [PaymentController::class, 'syncStatus']);
    Route::post('/payments/{idOrRef}/simulate-pay', [PaymentController::class, 'simulatePay']);

    // Buyer Product Reviews & Return Requests
    Route::post('/reviews/media/upload', [ReviewController::class, 'uploadMedia']);
    Route::post('/reviews', [ReviewController::class, 'store']);
    Route::post('/returns/media/upload', [ReturnRequestController::class, 'uploadEvidence']);
    Route::get('/returns', [ReturnRequestController::class, 'buyerIndex']);
    Route::post('/returns', [ReturnRequestController::class, 'store']);

    // Realtime Pulse & Chat (Buyer <-> Seller & Help Center <-> Moderator)
    Route::get('/realtime/pulse', [ChatController::class, 'pulse']);
    Route::get('/chat/conversations', [ChatController::class, 'conversations']);
    Route::post('/chat/conversations', [ChatController::class, 'startOrGetConversation']);
    Route::get('/chat/conversations/{id}', [ChatController::class, 'showConversation']);
    Route::post('/chat/conversations/{id}/messages', [ChatController::class, 'sendMessage']);
    Route::post('/chat/conversations/{id}/typing', [ChatController::class, 'setTyping']);
    Route::post('/chat/conversations/{id}/read', [ChatController::class, 'markRead']);

    // Internal Management & Role-to-Role Comms (Separated from Buyer Chat)
    Route::get('/internal-comms/recipients', [InternalCommsController::class, 'recipients']);
    Route::get('/internal-comms/threads', [InternalCommsController::class, 'threads']);
    Route::post('/internal-comms/send', [InternalCommsController::class, 'send']);
    Route::get('/internal-comms/threads/{id}', [InternalCommsController::class, 'showThread']);
    Route::post('/internal-comms/threads/{id}/reply', [InternalCommsController::class, 'reply']);
});

// Payment Webhook (Public with signature check)
Route::post('/webhooks/payment/{provider}', [PaymentWebhookController::class, 'handle']);

// Seller Onboarding & Store Management
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/seller/applications', [SellerApplicationController::class, 'apply']);
    Route::get('/seller/application', [SellerApplicationController::class, 'status']);
    Route::get('/seller/store', [SellerStoreController::class, 'show']);
    Route::patch('/seller/store', [SellerStoreController::class, 'update']);

    // Seller Catalog Management
    Route::post('/seller/media/upload', [MediaController::class, 'upload']);
    Route::apiResource('/seller/products', SellerProductController::class);
    Route::patch('/seller/products/{id}/discount', [PromotionController::class, 'updateProductDiscount']);
    Route::get('/seller/events', [PromotionController::class, 'sellerEvents']);
    Route::get('/seller/ads', [PromotionController::class, 'sellerAds']);
    Route::post('/seller/ads', [PromotionController::class, 'storeSellerAd']);
    Route::put('/seller/ads/{id}', [PromotionController::class, 'updateSellerAd']);
    Route::delete('/seller/ads/{id}', [PromotionController::class, 'deleteSellerAd']);
    Route::post('/seller/banners/upload', [PromotionController::class, 'uploadBannerImage']);

    // Seller Inventory Management
    Route::get('/seller/inventory', [SellerInventoryController::class, 'index']);
    Route::post('/seller/inventory/adjust', [SellerInventoryController::class, 'adjust']);

    // Seller Shipment Creation
    Route::post('/seller/orders/{sellerOrderId}/ship', [ShipmentController::class, 'createForSellerOrder']);

    // Seller Orders Management
    Route::get('/seller/orders', [OrderController::class, 'sellerOrders']);
    Route::put('/seller/orders/{id}/status', [OrderController::class, 'updateSellerOrderStatus']);

    // Seller Finance, Profit & Payout Cards
    Route::get('/seller/finance/summary', [SellerFinanceController::class, 'summary']);
    Route::get('/seller/payout-accounts', [SellerFinanceController::class, 'payoutAccounts']);
    Route::post('/seller/payout-accounts', [SellerFinanceController::class, 'storePayoutAccount']);
    Route::patch('/seller/payout-accounts/{id}/default', [SellerFinanceController::class, 'setDefaultPayoutAccount']);
    Route::delete('/seller/payout-accounts/{id}', [SellerFinanceController::class, 'destroyPayoutAccount']);
    Route::post('/seller/payouts', [SellerFinanceController::class, 'requestPayout']);
    Route::get('/seller/payouts/{id}/invoice', [SellerFinanceController::class, 'payoutInvoice']);

    // Seller Reviews & Return Management
    Route::get('/seller/reviews', [ReviewController::class, 'sellerIndex']);
    Route::post('/seller/reviews/{id}/reply', [ReviewController::class, 'sellerReply']);
    Route::get('/seller/returns', [ReturnRequestController::class, 'sellerIndex']);
    Route::post('/seller/returns/{id}/respond', [ReturnRequestController::class, 'sellerRespond']);
});

// Admin Review & Management Routes (Strict admin role protected)
Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/overview', [AdminDashboardController::class, 'overview']);
    Route::get('/monitoring', [AdminDashboardController::class, 'monitoring']);
    Route::get('/orders', [AdminDashboardController::class, 'orders']);
    Route::get('/users', [AdminDashboardController::class, 'users']);
    Route::post('/users', [AdminDashboardController::class, 'createUser']);
    Route::patch('/users/{id}/status', [AdminDashboardController::class, 'updateUserStatus']);
    Route::patch('/users/{id}/roles', [AdminDashboardController::class, 'updateUserRoles']);
    Route::get('/return-policy', [ModerationController::class, 'showReturnPolicy']);
    Route::put('/return-policy', [ModerationController::class, 'updateReturnPolicy']);

    Route::get('/categories', [AdminCategoryController::class, 'index']);
    Route::post('/categories', [AdminCategoryController::class, 'store']);
    Route::put('/categories/{id}', [AdminCategoryController::class, 'update']);
    Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy']);

    Route::get('/seller-applications', [AdminSellerReviewController::class, 'index']);
    Route::post('/seller-applications/{id}/approve', [AdminSellerReviewController::class, 'approve']);
    Route::post('/seller-applications/{id}/reject', [AdminSellerReviewController::class, 'reject']);

    Route::get('/vouchers', [VoucherController::class, 'adminIndex']);
    Route::post('/vouchers', [VoucherController::class, 'adminStore']);
    Route::patch('/vouchers/{id}/toggle', [VoucherController::class, 'adminToggle']);
    Route::delete('/vouchers/{id}', [VoucherController::class, 'adminDestroy']);

    // Admin Banners, Promo Events & Seller Ads
    Route::post('/banners/upload', [PromotionController::class, 'uploadBannerImage']);
    Route::get('/banners', [PromotionController::class, 'adminBanners']);
    Route::post('/banners', [PromotionController::class, 'storeBanner']);
    Route::put('/banners/{id}', [PromotionController::class, 'updateBanner']);
    Route::delete('/banners/{id}', [PromotionController::class, 'deleteBanner']);

    Route::get('/events', [PromotionController::class, 'adminEvents']);
    Route::post('/events', [PromotionController::class, 'storeEvent']);
    Route::put('/events/{id}', [PromotionController::class, 'updateEvent']);
    Route::delete('/events/{id}', [PromotionController::class, 'deleteEvent']);

    Route::get('/seller-ads', [PromotionController::class, 'adminSellerAds']);
    Route::patch('/seller-ads/{id}/status', [PromotionController::class, 'updateAdminSellerAdStatus']);
});

// Moderator Catalog, Review & Dispute Escalation Routes
Route::prefix('moderation')->middleware(['auth:sanctum', 'role:moderator,admin'])->group(function () {
    Route::get('/overview', [ModerationController::class, 'overview']);
    Route::get('/products', [ModerationController::class, 'products']);
    Route::patch('/products/{id}/status', [ModerationController::class, 'updateProductStatus']);
    Route::get('/reviews', [ModerationController::class, 'reviews']);
    Route::patch('/reviews/{id}/status', [ModerationController::class, 'updateReviewStatus']);
    Route::get('/disputes', [ModerationController::class, 'disputes']);
    Route::post('/disputes/{id}/verify', [ModerationController::class, 'verifyReturn']);
    Route::post('/disputes/{id}/escalate', [ModerationController::class, 'resolveDispute']);
    Route::get('/return-policy', [ModerationController::class, 'showReturnPolicy']);
    Route::put('/return-policy', [ModerationController::class, 'updateReturnPolicy']);
});

// AnterIn Logistics Operator & Courier Routes
Route::prefix('logistics')->middleware(['auth:sanctum', 'role:anterin_operator,courier,admin'])->group(function () {
    Route::get('/overview', [LogisticsController::class, 'overview']);
    Route::get('/shipments', [LogisticsController::class, 'shipments']);
    Route::post('/shipments/{id}/events', [LogisticsController::class, 'updateShipmentStatus']);
    Route::post('/shipments/{id}/location', [LogisticsController::class, 'updateCourierLocation']);
    Route::post('/media/upload', [LogisticsController::class, 'uploadProof']);
    Route::get('/tariffs', [LogisticsController::class, 'tariffs']);

    Route::post('/shipments/{id}/assign', [LogisticsController::class, 'assignCourier'])
        ->middleware('role:anterin_operator,admin');
    Route::post('/walk-in-shipments', [LogisticsController::class, 'createWalkInShipment'])
        ->middleware('role:anterin_operator,admin');
    Route::post('/tariff-proposals', [LogisticsController::class, 'proposeTariff'])
        ->middleware('role:anterin_operator,admin');
});

// Platform Finance & Refund Resolution Routes (Strict finance / admin role protected)
Route::prefix('finance')->middleware(['auth:sanctum', 'role:finance,admin'])->group(function () {
    Route::get('/overview', [FinanceDashboardController::class, 'overview']);
    Route::get('/ledger', [FinanceDashboardController::class, 'ledger']);
    Route::get('/payouts', [FinanceDashboardController::class, 'payouts']);
    Route::get('/payouts/{id}', [FinanceDashboardController::class, 'showPayout']);
    Route::get('/payouts/{id}/invoice', [SellerFinanceController::class, 'payoutInvoice']);
    Route::post('/payouts/{id}/approve', [FinanceDashboardController::class, 'approvePayout']);
    Route::post('/payouts/{id}/reject', [FinanceDashboardController::class, 'rejectPayout']);
    Route::get('/returns', [FinanceDashboardController::class, 'returns']);
    Route::get('/returns/{id}', [FinanceDashboardController::class, 'showReturn']);
    Route::post('/returns/{id}/resolve', [FinanceDashboardController::class, 'resolveReturn']);

    Route::get('/policies', [FinancePolicyController::class, 'showPolicies']);
    Route::put('/policies', [FinancePolicyController::class, 'updatePolicies']);

    Route::get('/commission-rules', [FinancePolicyController::class, 'commissionRules']);
    Route::post('/commission-rules', [FinancePolicyController::class, 'storeCommissionRule']);
    Route::put('/commission-rules/{id}', [FinancePolicyController::class, 'updateCommissionRule']);
    Route::patch('/commission-rules/{id}/toggle', [FinancePolicyController::class, 'toggleCommissionRule']);
    Route::delete('/commission-rules/{id}', [FinancePolicyController::class, 'destroyCommissionRule']);

    Route::get('/reconciliations', [FinanceReconciliationReportController::class, 'reconciliations']);
    Route::post('/reconciliations/preview', [FinanceReconciliationReportController::class, 'previewReconciliation']);
    Route::post('/reconciliations', [FinanceReconciliationReportController::class, 'storeReconciliation']);
    Route::get('/reconciliations/{id}', [FinanceReconciliationReportController::class, 'showReconciliation']);

    Route::get('/adjustments', [FinanceReconciliationReportController::class, 'adjustments']);
    Route::post('/adjustments', [FinanceReconciliationReportController::class, 'storeAdjustment']);

    Route::get('/reports', [FinanceReconciliationReportController::class, 'reports']);
    Route::get('/reports/export', [FinanceReconciliationReportController::class, 'exportReportsCsv']);

    Route::get('/anterin-tariffs', [FinancePolicyController::class, 'anterinTariffs']);
    Route::post('/anterin-tariffs/{id}/approve', [FinancePolicyController::class, 'approveAnterinTariff']);
    Route::post('/anterin-tariffs/{id}/reject', [FinancePolicyController::class, 'rejectAnterinTariff']);
});
