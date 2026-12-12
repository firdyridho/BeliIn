<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Catalog\Models\Category;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_admin_user_cannot_access_admin_endpoints(): void
    {
        $buyer = User::factory()->create();
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $buyer->roles()->attach($buyerRole->id);

        $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/admin/overview')
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'FORBIDDEN_ROLE');

        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/admin/categories', ['name' => 'Test Cat'])
            ->assertStatus(403);
    }

    public function test_admin_can_manage_categories_users_and_view_overview(): void
    {
        $admin = User::factory()->create();
        $adminRole = Role::create(['name' => 'Administrator', 'slug' => 'admin']);
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $moderatorRole = Role::create(['name' => 'Moderator', 'slug' => 'moderator']);
        $admin->roles()->attach($adminRole->id);

        $member = User::factory()->create();
        $member->roles()->attach($buyerRole->id);

        // Overview
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/overview')
            ->assertStatus(200)
            ->assertJsonPath('data.summary.total_users', 2);

        // Category CRUD
        $createCat = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/categories', [
                'name' => 'Kesehatan & Kecantikan',
                'description' => 'Produk perawatan tubuh',
                'sort_order' => 6,
            ]);

        $createCat->assertStatus(201)
            ->assertJsonPath('data.slug', 'kesehatan-kecantikan');

        $catId = $createCat->json('data.id');

        $this->actingAs($admin, 'sanctum')
            ->putJson("/api/v1/admin/categories/{$catId}", [
                'name' => 'Kesehatan',
                'status' => 'inactive',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.name', 'Kesehatan')
            ->assertJsonPath('data.status', 'inactive');

        $this->actingAs($admin, 'sanctum')
            ->deleteJson("/api/v1/admin/categories/{$catId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('categories', ['id' => $catId]);

        // Pure buyer cannot be promoted to internal staff role directly
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/users/{$member->id}/roles", [
                'roles' => ['buyer', 'moderator'],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'BUYER_ROLE_PROMOTION_FORBIDDEN');

        // Admin creates non-buyer role accounts directly
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/users', [
                'name' => 'Rudi Moderator',
                'email' => 'rudi.mod@beliin.test',
                'phone' => '081299990001',
                'password' => 'password123',
                'role' => 'moderator',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.roles.0', 'moderator');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/users/{$member->id}/status", [
                'status' => 'suspended',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'suspended');
    }

    public function test_database_seeder_creates_all_seven_prd_roles(): void
    {
        $this->seed();

        foreach (['admin', 'seller', 'buyer', 'finance', 'moderator', 'anterin_operator', 'courier'] as $slug) {
            $this->assertDatabaseHas('roles', ['slug' => $slug]);
        }
    }
}
