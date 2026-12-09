<?php

namespace App\Modules\Auth\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Http\Requests\LoginRequest;
use App\Modules\Auth\Http\Requests\RegisterRequest;
use App\Modules\Auth\Http\Resources\UserResource;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Services\TotpService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    use ApiResponse;

    private const MAX_LOGIN_ATTEMPTS = 5;

    private const LOCKOUT_SECONDS = 900; // 15 minutes

    private const MAX_IP_ATTEMPTS = 25;

    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $validated['password'] = Hash::make($validated['password']);
        $validated['status'] = 'active';

        $user = User::create($validated);
        $buyerRole = Role::firstOrCreate(['slug' => 'buyer'], ['name' => 'Buyer', 'description' => 'Regular customer']);
        $user->roles()->syncWithoutDetaching([$buyerRole->id]);
        $user->load('roles');
        $token = $user->createToken('auth_token')->plainTextToken;

        return $this->successResponse([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Registration successful', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $login = trim((string) $request->input('login'));
        $password = (string) $request->input('password');
        $ip = (string) $request->ip();

        $accountKey = 'login-attempt:'.Str::lower($login).'|'.$ip;
        $ipKey = 'login-ip:'.$ip;

        if (RateLimiter::tooManyAttempts($accountKey, self::MAX_LOGIN_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($accountKey);

            return $this->lockoutResponse($seconds);
        }

        if (RateLimiter::tooManyAttempts($ipKey, self::MAX_IP_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($ipKey);

            return $this->lockoutResponse($seconds);
        }

        $user = User::where('email', $login)
            ->orWhere('phone', $login)
            ->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            RateLimiter::hit($accountKey, self::LOCKOUT_SECONDS);
            RateLimiter::hit($ipKey, self::LOCKOUT_SECONDS);

            $remaining = max(0, self::MAX_LOGIN_ATTEMPTS - RateLimiter::attempts($accountKey));
            $suffix = $remaining > 0 ? " (Sisa {$remaining} percobaan sebelum dikunci 15 menit)" : '';

            return $this->errorResponse(
                'Invalid credentials'.$suffix,
                401,
                ['remaining_attempts' => [$remaining]],
                'INVALID_CREDENTIALS'
            );
        }

        if ($user->status !== 'active') {
            return $this->errorResponse('Account is not active', 403, null, 'ACCOUNT_INACTIVE');
        }

        RateLimiter::clear($accountKey);
        RateLimiter::clear($ipKey);

        $deviceName = $request->input('device_name', 'auth_token');

        if ($user->hasTwoFactorEnabled()) {
            $challengeToken = Str::random(64);
            Cache::put("2fa_challenge:{$challengeToken}", [
                'user_id' => $user->id,
                'device_name' => $deviceName,
            ], now()->addMinutes(5));

            return $this->successResponse([
                'requires_2fa' => true,
                'challenge_token' => $challengeToken,
                'email' => $user->email,
            ], 'Verifikasi kode 2FA Authenticator diperlukan.');
        }

        $user->update(['last_login_at' => now()]);
        $user->load('roles');
        $token = $user->createToken($deviceName)->plainTextToken;

        return $this->successResponse([
            'requires_2fa' => false,
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Login successful');
    }

    public function verifyTwoFactorLogin(Request $request, TotpService $totp): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'string', 'max:20'],
        ]);

        $challengeKey = '2fa_challenge:'.$validated['challenge_token'];
        $challenge = Cache::get($challengeKey);
        if (! is_array($challenge) || empty($challenge['user_id'])) {
            return $this->errorResponse(
                'Sesi verifikasi 2FA sudah kedaluwarsa. Silakan login ulang.',
                401,
                null,
                'TWO_FACTOR_EXPIRED'
            );
        }

        $throttleKey = '2fa-attempt:'.$challenge['user_id'].'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($throttleKey, self::MAX_LOGIN_ATTEMPTS)) {
            return $this->lockoutResponse(RateLimiter::availableIn($throttleKey));
        }

        $user = User::with('roles')->findOrFail($challenge['user_id']);
        $inputCode = strtoupper(trim($validated['code']));
        $secret = (string) $user->two_factor_secret;

        $verified = $totp->verifyCode($secret, $inputCode);
        $usedRecovery = false;

        if (! $verified) {
            $recoveryCodes = is_array($user->two_factor_recovery_codes) ? $user->two_factor_recovery_codes : [];
            $idx = array_search($inputCode, $recoveryCodes, true);
            if ($idx !== false) {
                $verified = true;
                $usedRecovery = true;
                unset($recoveryCodes[$idx]);
                $user->update(['two_factor_recovery_codes' => array_values($recoveryCodes)]);
            }
        }

        if (! $verified) {
            RateLimiter::hit($throttleKey, self::LOCKOUT_SECONDS);

            return $this->errorResponse(
                'Kode 2FA Authenticator atau recovery code tidak valid.',
                422,
                ['code' => ['Kode verifikasi 2FA tidak cocok.']],
                'INVALID_TWO_FACTOR_CODE'
            );
        }

        RateLimiter::clear($throttleKey);
        Cache::forget($challengeKey);

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken($challenge['device_name'] ?? 'auth_token')->plainTextToken;

        return $this->successResponse([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
            'used_recovery_code' => $usedRecovery,
        ], 'Login berhasil dengan verifikasi 2FA');
    }

    public function twoFactorStatus(Request $request): JsonResponse
    {
        $user = $request->user();
        $recoveryCount = is_array($user->two_factor_recovery_codes) ? count($user->two_factor_recovery_codes) : 0;

        return $this->successResponse([
            'enabled' => $user->hasTwoFactorEnabled(),
            'enabled_at' => $user->two_factor_enabled_at?->toISOString(),
            'recovery_codes_remaining' => $recoveryCount,
        ], 'Two-factor status retrieved');
    }

    public function twoFactorSetup(Request $request, TotpService $totp): JsonResponse
    {
        $user = $request->user();
        $secret = $totp->generateSecret();
        Cache::put("2fa_pending:{$user->id}", $secret, now()->addMinutes(15));

        return $this->successResponse([
            'secret' => $secret,
            'otpauth_uri' => $totp->getOtpAuthUri($user->email, $secret, 'BeliIn'),
            'issuer' => 'BeliIn',
            'account' => $user->email,
        ], '2FA secret generated. Scan QR dengan aplikasi Authenticator.');
    }

    public function twoFactorEnable(Request $request, TotpService $totp): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'min:6', 'max:10'],
        ]);

        $user = $request->user();
        $pendingSecret = Cache::get("2fa_pending:{$user->id}");

        if (! $pendingSecret) {
            return $this->errorResponse(
                'Sesi setup 2FA belum dibuat atau sudah kedaluwarsa. Klik Mulai Setup lagi.',
                422,
                null,
                'SETUP_EXPIRED'
            );
        }

        if (! $totp->verifyCode((string) $pendingSecret, $validated['code'])) {
            return $this->errorResponse(
                'Kode 6 digit dari aplikasi Authenticator tidak cocok. Pastikan jam perangkat Anda sinkron.',
                422,
                ['code' => ['Kode Authenticator tidak valid']],
                'INVALID_TOTP_CODE'
            );
        }

        $recoveryCodes = $totp->generateRecoveryCodes(8);

        $user->update([
            'two_factor_secret' => $pendingSecret,
            'two_factor_recovery_codes' => $recoveryCodes,
            'two_factor_enabled_at' => now(),
        ]);

        Cache::forget("2fa_pending:{$user->id}");
        $user->load('roles');

        return $this->successResponse([
            'user' => new UserResource($user),
            'two_factor_enabled' => true,
            'recovery_codes' => $recoveryCodes,
        ], 'Autentikasi 2FA berhasil diaktifkan.');
    }

    public function twoFactorDisable(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (! Hash::check($validated['password'], $user->password)) {
            return $this->errorResponse('Kata sandi tidak cocok.', 422, [
                'password' => ['Kata sandi tidak cocok.'],
            ]);
        }

        $user->update([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_enabled_at' => null,
        ]);
        $user->load('roles');

        return $this->successResponse([
            'user' => new UserResource($user),
            'two_factor_enabled' => false,
        ], 'Autentikasi 2FA telah dinonaktifkan.');
    }

    public function me(Request $request): JsonResponse
    {
        return $this->successResponse(new UserResource($request->user()->load('roles')), 'User profile retrieved');
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user->id)],
        ]);

        $user->update($validated);
        $user->load('roles');

        return $this->successResponse(new UserResource($user), 'Profil berhasil diperbarui');
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            return $this->errorResponse('Kata sandi saat ini tidak cocok.', 422, [
                'current_password' => ['Kata sandi saat ini tidak cocok.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        return $this->successResponse(null, 'Kata sandi berhasil diperbarui');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return $this->successResponse(null, 'Successfully logged out');
    }

    private function lockoutResponse(int $seconds): JsonResponse
    {
        $mins = intdiv($seconds, 60);
        $secs = $seconds % 60;
        $waitText = $mins > 0 ? "{$mins} menit {$secs} detik" : "{$secs} detik";

        return $this->errorResponse(
            "Terlalu banyak percobaan login gagal. Demi keamanan akun, coba lagi dalam {$waitText}.",
            429,
            ['retry_after' => [$seconds]],
            'TOO_MANY_ATTEMPTS'
        );
    }
}
