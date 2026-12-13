<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(
            \App\Modules\Payment\Contracts\PaymentGatewayInterface::class,
            function () {
                $driver = config('services.payment.driver', 'auto');
                $hasMidtransKey = filled(config('services.midtrans.server_key'));

                if ($driver === 'midtrans' || ($driver === 'auto' && $hasMidtransKey)) {
                    return new \App\Modules\Payment\Services\MidtransPaymentGateway();
                }

                return new \App\Modules\Payment\Services\SimulatedPaymentGateway();
            }
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
