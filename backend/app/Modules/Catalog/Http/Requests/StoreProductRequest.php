<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        $seller = $this->user()->seller;

        return $seller && $seller->isVerified() && $seller->store;
    }

    public function rules(): array
    {
        return [
            'category_id' => ['required', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'condition' => ['nullable', 'string', 'in:new,used'],
            'status' => ['nullable', 'string', 'in:draft,published'],
            'weight_gram' => ['required', 'integer', 'min:1'],
            'return_window_days' => ['nullable', 'integer', 'min:1', 'max:90'],
            'return_policy_note' => ['nullable', 'string', 'max:500'],
            'primary_image' => ['nullable', 'string', 'max:2048'],
            'images' => ['nullable', 'array'],
            'images.*' => ['string', 'max:2048'],
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.sku' => ['required', 'string', 'unique:product_variants,sku'],
            'variants.*.variant_name' => ['required', 'string', 'max:100'],
            'variants.*.price_amount' => ['required', 'integer', 'min:0'],
            'variants.*.compare_at_price_amount' => ['nullable', 'integer', 'min:0'],
            'variants.*.initial_stock' => ['nullable', 'integer', 'min:0'],
            'variants.*.attributes' => ['nullable', 'array'],
        ];
    }
}
