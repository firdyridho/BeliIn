<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaController extends Controller
{
    use ApiResponse;

    public function upload(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->isVerified() || ! $seller->store) {
            return $this->errorResponse('Hanya seller terverifikasi yang dapat mengunggah foto produk', 403, null, 'FORBIDDEN');
        }

        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'folder' => ['nullable', 'string', 'in:products,stores'],
        ]);

        $folder = $validated['folder'] ?? 'products';
        $path = Storage::disk('public')->putFile($folder, $request->file('image'));

        return $this->successResponse([
            'path' => $path,
            'url' => '/api/v1/media/'.$path,
        ], 'Image uploaded successfully', 201);
    }

    public function show(string $path): StreamedResponse|JsonResponse
    {
        $cleanPath = ltrim($path, '/');

        if ($cleanPath === '' || str_contains($cleanPath, '..')) {
            return $this->errorResponse('Invalid media path', 400, null, 'INVALID_PATH');
        }

        if (! Storage::disk('public')->exists($cleanPath)) {
            return $this->errorResponse('Media not found', 404, null, 'NOT_FOUND');
        }

        return Storage::disk('public')->response($cleanPath, null, [
            'Cache-Control' => 'public, max-age=31536000',
        ]);
    }
}
