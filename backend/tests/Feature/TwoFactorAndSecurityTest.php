<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Services\TotpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TwoFactorAndSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_brute_force_protection_locks_out_after_five_failed_attempts(): void
    {
        $role = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $user = User::factory()->create([
            'email' => 'victim@beliin.test',
            'password' => bcrypt('StrongPass123'),
        ]);
        $user->roles()->attach($role->id);

        for ($i = 1; $i <= 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'victim@beliin.test',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        // 6th attempt even with right password is blocked with 429
        $this->postJson('/api/v1/auth/login', [
            'email' => 'victim@beliin.test',
            'password' => 'StrongPass123',
        ])
            ->assertStatus(429)
            ->assertJsonPath('error.code', 'TOO_MANY_ATTEMPTS');
    }

    public function test_two_factor_authenticator_setup_login_recovery_and_disable(): void
    {
        $role = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $user = User::factory()->create([
            'email' => 'secure@beliin.test',
            'password' => bcrypt('SecurePass123'),
        ]);
        $user->roles()->attach($role->id);

        /** @var TotpService $totp */
        $totp = app(TotpService::class);

        // 1. Setup 2FA
        $setupRes = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/2fa/setup')
            ->assertStatus(200);

        $secret = $setupRes->json('data.secret');
        $this->assertNotEmpty($secret);
        $this->assertStringContainsString('otpauth://totp/BeliIn', $setupRes->json('data.otpauth_uri'));

        // Wrong code fails enable
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/2fa/enable', ['code' => '000000'])
            ->assertStatus(422);

        // Valid TOTP code enables 2FA & yields 8 recovery codes
        $validCode = $totp->calculateCode($secret);
        $enableRes = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/auth/2fa/enable', ['code' => $validCode])
            ->assertStatus(200)
            ->assertJsonPath('data.two_factor_enabled', true);

        $recoveryCodes = $enableRes->json('data.recovery_codes');
        $this->assertCount(8, $recoveryCodes);

        // 2. Password login returns 2FA challenge instead of direct token
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'email' => 'secure@beliin.test',
            'password' => 'SecurePass123',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.requires_2fa', true);

        $challengeToken = $loginRes->json('data.challenge_token');
        $this->assertNotEmpty($challengeToken);
        $this->assertNull($loginRes->json('data.token'));

        // Wrong OTP fails
        $this->postJson('/api/v1/auth/login/2fa', [
            'challenge_token' => $challengeToken,
            'code' => '999999',
        ])->assertStatus(422);

        // Valid OTP succeeds & grants token
        $otpNow = $totp->calculateCode($secret);
        $this->postJson('/api/v1/auth/login/2fa', [
            'challenge_token' => $challengeToken,
            'code' => $otpNow,
        ])
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['user', 'token']]);

        // 3. Recovery code login works once and gets consumed
        $login2 = $this->postJson('/api/v1/auth/login', [
            'email' => 'secure@beliin.test',
            'password' => 'SecurePass123',
        ])->assertStatus(200);
        $challenge2 = $login2->json('data.challenge_token');

        $this->postJson('/api/v1/auth/login/2fa', [
            'challenge_token' => $challenge2,
            'code' => $recoveryCodes[0],
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.used_recovery_code', true);

        // 4. Disable 2FA
        $this->actingAs($user->fresh(), 'sanctum')
            ->postJson('/api/v1/auth/2fa/disable', ['password' => 'SecurePass123'])
            ->assertStatus(200)
            ->assertJsonPath('data.two_factor_enabled', false);
    }
}
