<?php

namespace App\Modules\Order\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReturnPolicy extends Model
{
    use HasFactory;

    public const DEFAULT_ALLOWED_REASONS = [
        'damaged',
        'wrong_item',
        'not_as_described',
        'missing_parts',
        'other',
    ];

    protected $fillable = [
        'min_return_window_days',
        'max_return_window_days',
        'require_evidence_image',
        'allowed_reason_codes_json',
        'policy_guidelines',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'min_return_window_days' => 'integer',
            'max_return_window_days' => 'integer',
            'require_evidence_image' => 'boolean',
            'allowed_reason_codes_json' => 'array',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function active(): self
    {
        $policy = self::query()->first();
        if ($policy) {
            return $policy;
        }

        return self::create([
            'min_return_window_days' => 3,
            'max_return_window_days' => 14,
            'require_evidence_image' => true,
            'allowed_reason_codes_json' => self::DEFAULT_ALLOWED_REASONS,
            'policy_guidelines' => 'Standar Retur BeliIn: Pembeli berhak mengajukan retur minimal 3 hari setelah barang diterima untuk kondisi rusak fisik, cacat fungsi, salah kirim, atau kelengkapan kurang dengan menyertakan foto bukti yang jelas.',
        ]);
    }

    /**
     * Validate seller product return rule against platform minimum standard.
     * Returns error message string if contradictory, or null when valid.
     */
    public function validateProductPolicy(?int $windowDays, ?string $policyNote): ?string
    {
        if ($windowDays !== null) {
            if ($windowDays < $this->min_return_window_days) {
                return "Batas waktu retur produk minimal {$this->min_return_window_days} hari agar tidak bertentangan dengan standar retur aplikasi BeliIn.";
            }
            if ($windowDays > $this->max_return_window_days) {
                return "Batas waktu retur produk maksimal {$this->max_return_window_days} hari sesuai kebijakan platform BeliIn.";
            }
        }

        if ($policyNote !== null && trim($policyNote) !== '') {
            $normalized = mb_strtolower($policyNote);
            $forbiddenPhrases = [
                'tidak menerima retur',
                'tidak bisa retur',
                'no return',
                'non refundable',
                'non-refundable',
                'barang yang sudah dibeli tidak dapat dikembalikan',
                'no refund',
            ];
            foreach ($forbiddenPhrases as $phrase) {
                if (str_contains($normalized, $phrase)) {
                    return 'Catatan kebijakan retur produk tidak boleh bertentangan dengan standar perlindungan pembeli BeliIn (larangan penolakan retur mutlak).';
                }
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public function toApiArray(): array
    {
        return [
            'min_return_window_days' => (int) $this->min_return_window_days,
            'max_return_window_days' => (int) $this->max_return_window_days,
            'require_evidence_image' => (bool) $this->require_evidence_image,
            'allowed_reason_codes' => $this->allowed_reason_codes_json ?? self::DEFAULT_ALLOWED_REASONS,
            'policy_guidelines' => $this->policy_guidelines,
            'updated_by_name' => $this->updater?->name,
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
