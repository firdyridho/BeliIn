<?php

namespace App\Modules\Auth\Services;

use Illuminate\Support\Str;

/**
 * Pure-PHP RFC 6238 TOTP (Time-based One-Time Password) & Base32 utility
 * compatible with Google Authenticator, Authy, Microsoft Authenticator, and 1Password.
 */
class TotpService
{
    private const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    private const PERIOD = 30;

    private const DIGITS = 6;

    public function generateSecret(int $length = 32): string
    {
        $bytes = random_bytes(20);

        return substr($this->base32Encode($bytes), 0, $length);
    }

    public function getOtpAuthUri(string $accountEmail, string $secret, string $issuer = 'BeliIn'): string
    {
        $label = rawurlencode("{$issuer}:{$accountEmail}");
        $issuerParam = rawurlencode($issuer);

        return "otpauth://totp/{$label}?secret={$secret}&issuer={$issuerParam}&algorithm=SHA1&digits=".self::DIGITS.'&period='.self::PERIOD;
    }

    public function verifyCode(string $secret, string $code, int $window = 1, ?int $timestamp = null): bool
    {
        $cleanCode = preg_replace('/\D+/', '', trim($code));
        if (strlen($cleanCode) !== self::DIGITS) {
            return false;
        }

        $timeSlice = (int) floor(($timestamp ?? time()) / self::PERIOD);

        for ($i = -$window; $i <= $window; $i++) {
            $expected = $this->calculateCode($secret, $timeSlice + $i);
            if (hash_equals($expected, $cleanCode)) {
                return true;
            }
        }

        return false;
    }

    public function calculateCode(string $secret, ?int $timeSlice = null): string
    {
        $slice = $timeSlice ?? (int) floor(time() / self::PERIOD);
        $secretKey = $this->base32Decode($secret);
        if ($secretKey === '') {
            return '';
        }

        // Pack 64-bit big-endian counter
        $timeBytes = pack('N*', 0).pack('N*', $slice);
        $hash = hash_hmac('sha1', $timeBytes, $secretKey, true);

        $offset = ord(substr($hash, -1)) & 0x0F;
        $truncated = (
            ((ord($hash[$offset]) & 0x7F) << 24) |
            ((ord($hash[$offset + 1]) & 0xFF) << 16) |
            ((ord($hash[$offset + 2]) & 0xFF) << 8) |
            (ord($hash[$offset + 3]) & 0xFF)
        );

        $otp = $truncated % (10 ** self::DIGITS);

        return str_pad((string) $otp, self::DIGITS, '0', STR_PAD_LEFT);
    }

    /**
     * @return array<int, string>
     */
    public function generateRecoveryCodes(int $count = 8): array
    {
        $codes = [];
        for ($i = 0; $i < $count; $i++) {
            $codes[] = strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4));
        }

        return $codes;
    }

    private function base32Encode(string $data): string
    {
        $binary = '';
        $len = strlen($data);
        for ($i = 0; $i < $len; $i++) {
            $binary .= str_pad(decbin(ord($data[$i])), 8, '0', STR_PAD_LEFT);
        }

        $encoded = '';
        foreach (str_split($binary, 5) as $chunk) {
            if (strlen($chunk) < 5) {
                $chunk = str_pad($chunk, 5, '0', STR_PAD_RIGHT);
            }
            $encoded .= self::BASE32_ALPHABET[bindec($chunk)];
        }

        return $encoded;
    }

    private function base32Decode(string $secret): string
    {
        $clean = strtoupper(preg_replace('/[^A-Z2-7]/', '', $secret));
        if ($clean === '') {
            return '';
        }

        $binary = '';
        $len = strlen($clean);
        for ($i = 0; $i < $len; $i++) {
            $pos = strpos(self::BASE32_ALPHABET, $clean[$i]);
            if ($pos === false) {
                continue;
            }
            $binary .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
        }

        $output = '';
        foreach (str_split($binary, 8) as $byte) {
            if (strlen($byte) === 8) {
                $output .= chr(bindec($byte));
            }
        }

        return $output;
    }
}
