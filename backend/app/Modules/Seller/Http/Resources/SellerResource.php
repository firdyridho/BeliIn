<?php

namespace App\Modules\Seller\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SellerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'status' => $this->status,
            'verification_level' => $this->verification_level,
            'verified_at' => $this->verified_at?->toISOString(),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'phone' => $this->user->phone,
            ]),
            'store' => new StoreResource($this->whenLoaded('store')),
            'verifications' => $this->whenLoaded('verifications', fn () => $this->verifications->map(fn ($v) => [
                'id' => $v->id,
                'document_type' => $v->document_type,
                'document_number' => $v->document_number,
                'status' => $v->status,
                'submitted_at' => $v->submitted_at?->toISOString(),
            ])),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
