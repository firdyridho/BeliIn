<?php

namespace Database\Seeders;

use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Models\PromoEvent;
use App\Modules\Catalog\Models\SellerAd;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Seller\Models\Store;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class MarketplaceShowcaseSeeder extends Seeder
{
    public function run(): void
    {
        $stores = Store::where('status', 'active')->get();
        if ($stores->isEmpty()) {
            return;
        }

        // Ensure all 8 categories exist
        $categoriesData = [
            ['slug' => 'elektronik', 'name' => 'Elektronik & Gadget', 'sort_order' => 1],
            ['slug' => 'fashion-pria', 'name' => 'Fashion Pria', 'sort_order' => 2],
            ['slug' => 'fashion-wanita', 'name' => 'Fashion Wanita', 'sort_order' => 3],
            ['slug' => 'kebutuhan-rumah', 'name' => 'Kebutuhan Rumah & Dapur', 'sort_order' => 4],
            ['slug' => 'aksesoris-olahraga', 'name' => 'Aksesoris & Outdoor', 'sort_order' => 5],
            ['slug' => 'kecantikan-skincare', 'name' => 'Kecantikan & Skincare', 'sort_order' => 6],
            ['slug' => 'komputer-laptop', 'name' => 'Komputer & Laptop', 'sort_order' => 7],
            ['slug' => 'makanan-minuman', 'name' => 'Makanan & Kopi', 'sort_order' => 8],
        ];

        $categories = [];
        foreach ($categoriesData as $cat) {
            $categories[$cat['slug']] = Category::updateOrCreate(
                ['slug' => $cat['slug']],
                ['name' => $cat['name'], 'sort_order' => $cat['sort_order'], 'status' => 'active']
            );
        }

        // Featured Flash Deal Event
        $flashEvent = PromoEvent::firstOrCreate(
            ['slug' => 'mega-flash-sale-beliin'],
            [
                'title' => 'Mega Flash Sale BeliIn',
                'subtitle' => 'Diskon spesial hingga 40% untuk produk pilihan dari toko terverifikasi.',
                'badge_text' => 'Flash Deal',
                'banner_image_url' => '/banners/hero-mega-sale.jpg',
                'bg_gradient' => 'from-blue-700 via-blue-600 to-indigo-700',
                'discount_percent' => 25,
                'starts_at' => now()->subHour(),
                'ends_at' => now()->addDays(3),
                'is_active' => true,
                'is_featured' => true,
            ]
        );

        // Rich multi-category products catalog
        $catalogItems = [
            // Elektronik & Gadget
            ['cat' => 'elektronik', 'name' => 'Headphone Wireless ANC Pro Max', 'price' => 899000, 'disc' => 30, 'weight' => 420, 'img' => '/banners/hero-mega-sale.jpg'],
            ['cat' => 'elektronik', 'name' => 'Smartwatch AMOLED Fitness GPS', 'price' => 649000, 'disc' => 20, 'weight' => 180, 'img' => '/banners/hero-mega-sale.jpg'],
            ['cat' => 'elektronik', 'name' => 'TWS Earbuds Low Latency Gaming', 'price' => 279000, 'disc' => 0, 'weight' => 120, 'img' => '/banners/hero-mega-sale.jpg'],

            // Fashion Pria
            ['cat' => 'fashion-pria', 'name' => 'Kemeja Oxford Lengan Panjang Slim Fit', 'price' => 189000, 'disc' => 15, 'weight' => 320, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'fashion-pria', 'name' => 'Sneakers Running Breathable Cloud', 'price' => 459000, 'disc' => 25, 'weight' => 750, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'fashion-pria', 'name' => 'Jaket Coach Windbreaker Waterproof', 'price' => 325000, 'disc' => 0, 'weight' => 500, 'img' => '/banners/promo-fashion-lifestyle.jpg'],

            // Fashion Wanita
            ['cat' => 'fashion-wanita', 'name' => 'Tas Selempang Kulit Minimalist Tan', 'price' => 389000, 'disc' => 35, 'weight' => 480, 'img' => '/banners/hero-mega-sale.jpg'],
            ['cat' => 'fashion-wanita', 'name' => 'Kacamata Polarized UV400 Classic', 'price' => 159000, 'disc' => 20, 'weight' => 140, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'fashion-wanita', 'name' => 'Cardigan Knitwear Premium Pastel', 'price' => 215000, 'disc' => 0, 'weight' => 360, 'img' => '/banners/promo-fashion-lifestyle.jpg'],

            // Kebutuhan Rumah & Dapur
            ['cat' => 'kebutuhan-rumah', 'name' => 'Air Fryer Digital Low Watt 4.5L', 'price' => 799000, 'disc' => 25, 'weight' => 3200, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'kebutuhan-rumah', 'name' => 'Mesin Espresso Kopi Otomatis 15 Bar', 'price' => 1490000, 'disc' => 20, 'weight' => 3800, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'kebutuhan-rumah', 'name' => 'Smart Speaker WiFi Assistant', 'price' => 429000, 'disc' => 0, 'weight' => 650, 'img' => '/banners/promo-home-tech.jpg'],

            // Aksesoris & Outdoor
            ['cat' => 'aksesoris-olahraga', 'name' => 'Tas Ransel Canvas Waterproof 28L', 'price' => 349000, 'disc' => 15, 'weight' => 780, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'aksesoris-olahraga', 'name' => 'Botol Tumbler Stainless Vacuum 1L', 'price' => 139000, 'disc' => 0, 'weight' => 390, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'aksesoris-olahraga', 'name' => 'Matras Yoga TPE Anti-Slip 8mm', 'price' => 175000, 'disc' => 10, 'weight' => 950, 'img' => '/banners/promo-fashion-lifestyle.jpg'],

            // Kecantikan & Skincare
            ['cat' => 'kecantikan-skincare', 'name' => 'Serum Niacinamide 10% Brightening', 'price' => 129000, 'disc' => 30, 'weight' => 150, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'kecantikan-skincare', 'name' => 'Sunscreen Gel SPF 50 PA++++', 'price' => 95000, 'disc' => 15, 'weight' => 130, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
            ['cat' => 'kecantikan-skincare', 'name' => 'Moisturizer Ceramide Barrier Repair', 'price' => 145000, 'disc' => 0, 'weight' => 180, 'img' => '/banners/promo-fashion-lifestyle.jpg'],

            // Komputer & Laptop
            ['cat' => 'komputer-laptop', 'name' => 'Ultrabook 14 Inch Core i5 16GB/512GB', 'price' => 8499000, 'disc' => 15, 'weight' => 1600, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'komputer-laptop', 'name' => 'Keyboard Mechanical Wireless 75%', 'price' => 549000, 'disc' => 25, 'weight' => 820, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'komputer-laptop', 'name' => 'Mouse Ergonomis Silent Click Bluetooth', 'price' => 199000, 'disc' => 0, 'weight' => 160, 'img' => '/banners/promo-home-tech.jpg'],

            // Makanan & Kopi
            ['cat' => 'makanan-minuman', 'name' => 'Kopi Arabica Gayo Specialty 250g', 'price' => 89000, 'disc' => 20, 'weight' => 270, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'makanan-minuman', 'name' => 'Matcha Powder Uji Ceremonial Grade 100g', 'price' => 135000, 'disc' => 0, 'weight' => 150, 'img' => '/banners/promo-home-tech.jpg'],
            ['cat' => 'makanan-minuman', 'name' => 'Granola Almond Madu Panggang 500g', 'price' => 75000, 'disc' => 15, 'weight' => 540, 'img' => '/banners/promo-fashion-lifestyle.jpg'],
        ];

        $seededProducts = [];
        foreach ($catalogItems as $idx => $item) {
            $store = $stores[$idx % $stores->count()];
            $category = $categories[$item['cat']];
            $slug = Str::slug($item['name']);

            $product = Product::firstOrCreate(
                ['slug' => $slug],
                [
                    'store_id' => $store->id,
                    'category_id' => $category->id,
                    'name' => $item['name'],
                    'description' => "{$item['name']} kualitas pilihan dari {$store->name}. Pengiriman cepat dan aman dengan AnterIn Express serta garansi retur BeliIn.",
                    'condition' => 'new',
                    'status' => 'published',
                    'weight_gram' => $item['weight'],
                    'discount_percent' => $item['disc'] > 0 ? $item['disc'] : null,
                    'discount_starts_at' => $item['disc'] > 0 ? now()->subHour() : null,
                    'discount_ends_at' => $item['disc'] > 0 ? now()->addDays(5) : null,
                    'promo_event_id' => $item['disc'] >= 25 ? $flashEvent->id : null,
                    'published_at' => now(),
                ]
            );

            $variant = ProductVariant::firstOrCreate(
                ['product_id' => $product->id, 'sku' => 'SKU-SHOW-'.str_pad((string) ($idx + 1), 3, '0', STR_PAD_LEFT)],
                [
                    'variant_name' => 'Standar',
                    'price_amount' => $item['price'],
                    'status' => 'active',
                ]
            );

            Inventory::firstOrCreate(
                ['product_variant_id' => $variant->id],
                [
                    'available_quantity' => 35,
                    'reserved_quantity' => 0,
                    'sold_quantity' => 5 + ($idx % 12),
                    'low_stock_threshold' => 5,
                ]
            );

            if ($product->images()->count() === 0) {
                ProductImage::create([
                    'product_id' => $product->id,
                    'file_path' => $item['img'],
                    'sort_order' => 0,
                ]);
            }

            $seededProducts[] = $product;
        }

        // Default Admin Banners
        if (Banner::count() === 0) {
            Banner::create([
                'title' => 'Semua yang Anda Butuhkan, Dalam Satu Tempat',
                'subtitle' => 'Belanja multi-toko dengan stok terjamin, diskon seller & event resmi, serta pembayaran Midtrans & COD.',
                'badge_text' => 'Promo Resmi BeliIn',
                'cta_label' => 'Belanja Sekarang',
                'cta_url' => '/catalog',
                'image_url' => '/banners/hero-mega-sale.jpg',
                'bg_gradient' => 'from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]',
                'placement' => 'hero_main',
                'sort_order' => 1,
                'is_active' => true,
            ]);
            Banner::create([
                'title' => 'Promo Perangkat Rumah & Elektronik',
                'subtitle' => 'Hemat hingga 25% untuk peralatan kopi, dapur pintar, dan laptop kerja.',
                'badge_text' => 'Rumah & Tech',
                'cta_label' => 'Lihat Promo',
                'cta_url' => '/catalog?promo=flash',
                'image_url' => '/banners/promo-home-tech.jpg',
                'bg_gradient' => 'from-sky-100 via-blue-50 to-indigo-100',
                'placement' => 'promo_split',
                'sort_order' => 2,
                'is_active' => true,
            ]);
            Banner::create([
                'title' => 'Koleksi Fashion, Sneakers & Skincare',
                'subtitle' => 'Temukan produk gaya hidup terlaris dengan diskon spesial dari seller mitra.',
                'badge_text' => 'Gaya & Lifestyle',
                'cta_label' => 'Jelajahi Diskon',
                'cta_url' => '/catalog?promo=flash',
                'image_url' => '/banners/promo-fashion-lifestyle.jpg',
                'bg_gradient' => 'from-amber-100 via-amber-50 to-orange-100',
                'placement' => 'promo_split',
                'sort_order' => 3,
                'is_active' => true,
            ]);
        }

        // Default Seller Ads (Featured Products)
        if (SellerAd::count() === 0 && count($seededProducts) >= 4) {
            foreach (array_slice($seededProducts, 0, 4) as $p) {
                SellerAd::create([
                    'store_id' => $p->store_id,
                    'product_id' => $p->id,
                    'title' => $p->name,
                    'subtitle' => 'Produk sorotan toko mitra BeliIn',
                    'badge_text' => 'Pilihan Toko',
                    'placement' => 'featured_product',
                    'discount_percent' => $p->discount_percent,
                    'status' => 'active',
                ]);
            }
        }
    }
}
