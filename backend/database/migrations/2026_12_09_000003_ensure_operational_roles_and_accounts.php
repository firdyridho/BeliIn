<?php

use App\Models\User;
use App\Modules\Auth\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Hash;

return new class extends Migration
{
    public function up(): void
    {
        if (app()->environment('testing')) {
            return;
        }

        $roles = [
            'admin' => ['Administrator', 'Marketplace administrator'],
            'seller' => ['Seller', 'Verified store merchant'],
            'buyer' => ['Buyer', 'Regular customer'],
            'finance' => ['Finance', 'Marketplace finance & reconciliation'],
            'moderator' => ['Moderator', 'Catalog & dispute moderator'],
            'anterin_operator' => ['AnterIn Operator', 'Logistics dispatch operator'],
            'courier' => ['Courier', 'AnterIn delivery courier'],
        ];

        $roleModels = [];
        foreach ($roles as $slug => [$name, $description]) {
            $roleModels[$slug] = Role::firstOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'description' => $description]
            );
        }

        $accounts = [
            [
                'email' => 'finance@beliin.test',
                'name' => 'Siti Finance',
                'phone' => '081100000002',
                'role' => 'finance',
            ],
            [
                'email' => 'moderator@beliin.test',
                'name' => 'Agus Moderator',
                'phone' => '081100000003',
                'role' => 'moderator',
            ],
            [
                'email' => 'operator@anterin.test',
                'name' => 'Dimas AnterIn Operator',
                'phone' => '081100000004',
                'role' => 'anterin_operator',
            ],
            [
                'email' => 'courier@anterin.test',
                'name' => 'Bambang Kurir',
                'phone' => '081100000005',
                'role' => 'courier',
            ],
        ];

        foreach ($accounts as $acc) {
            $existing = User::where('email', $acc['email'])->first();

            if ($existing) {
                $existing->update([
                    'status' => 'active',
                    'email_verified_at' => $existing->email_verified_at ?? now(),
                ]);
                $user = $existing;
            } else {
                $phoneInUse = User::where('phone', $acc['phone'])->exists();
                $user = User::create([
                    'name' => $acc['name'],
                    'email' => $acc['email'],
                    'phone' => $phoneInUse ? null : $acc['phone'],
                    'password' => Hash::make('password'),
                    'status' => 'active',
                    'email_verified_at' => now(),
                ]);
            }

            $user->roles()->syncWithoutDetaching([$roleModels[$acc['role']]->id]);
        }
    }

    public function down(): void
    {
        // Keep seeded operational roles and accounts intact on rollback.
    }
};
