# Role and permission matrix

This matrix is the single source of truth. Three places enforce it and must stay in sync:

1. `src/lib/rbac.ts`: server actions, route handlers and admin pages call `assertPermission()` before any read or write.
2. `supabase/migrations/*`: tables `roles`, `permissions`, `role_permissions` and `user_roles`, plus the SQL function `public.has_permission(text)` used inside row-level security policies.
3. This document.

A unit test (`tests/unit/rbac-matrix.test.ts`) fails if the code matrix and the seeded SQL matrix differ.

## Roles

| Role key | Name | Kind | How it is granted |
| --- | --- | --- | --- |
| `super_admin` | Super Administrator | Staff | Only by the provisioning script (first account) or by another Super Administrator |
| `admin` | Administrator | Staff | By a Super Administrator |
| `content_manager` | Content Manager | Staff | By a Super Administrator or Administrator |
| `booking_manager` | Booking Manager | Staff | By a Super Administrator or Administrator |
| `store_manager` | Store Manager | Staff | By a Super Administrator or Administrator |
| `finance_manager` | Finance Manager | Staff | By a Super Administrator |
| `registered_user` | Registered User | Member | Automatically, on sign-up with a verified email |
| `vip_member` | VIP Member | Member | Derived: an active subscription to a VIP-tier membership plan. Never assigned by hand |

Rules:

- Public registration always creates `registered_user` only. The sign-up trigger ignores any role in the sign-up metadata.
- Nobody can change their own roles (enforced in the server action and in the database function `assign_role`).
- The last active Super Administrator cannot be demoted, suspended or deleted (enforced by a database trigger).
- A person may hold several staff roles; permissions are the union.
- Staff accounts must complete MFA (authenticator app, session level AAL2) before any `/admin` page or admin action runs.
- Suspended accounts lose all access at the next request: the proxy and `has_permission()` both check `profiles.status = 'active'`.

## Permissions

| Permission | Allows | super_admin | admin | content | booking | store | finance |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `dashboard.view` | Open `/admin` overview | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `analytics.view` | View traffic and conversion analytics | ✓ | ✓ | ✓ | | ✓ | ✓ |
| `users.view` | View customer profiles | ✓ | ✓ | | ✓ | ✓ | ✓ |
| `users.manage` | Suspend, reactivate and edit customer accounts | ✓ | ✓ | | | | |
| `admins.manage` | Invite staff, assign and remove staff roles | ✓ | ✓¹ | | | | |
| `roles.manage` | Change which permissions a role has | ✓ | | | | | |
| `security.view` | Read audit and security logs | ✓ | ✓ | | | | |
| `security.manage` | Security settings (MFA policy, sessions, lockouts) | ✓ | | | | | |
| `settings.manage` | System settings, payment provider, integrations | ✓ | | | | | |
| `modules.manage` | Enable or disable optional website modules | ✓ | ✓ | | | | |
| `branding.manage` | Logo, colours, social links, contact information | ✓ | ✓ | | | | |
| `content.manage` | Pages, homepage, biography, navigation | ✓ | ✓ | ✓ | | | |
| `media.manage` | Media library uploads and deletions | ✓ | ✓ | ✓ | | | |
| `music.manage` | Releases, tracks, credits, streaming links, beats | ✓ | ✓ | ✓ | | | |
| `videos.manage` | Video library | ✓ | ✓ | ✓ | | | |
| `events.manage` | Events and event media | ✓ | ✓ | | | | |
| `bookings.manage` | Booking requests, status, notes, availability | ✓ | ✓ | | ✓ | | |
| `quotations.manage` | Quotations and studio service requests | ✓ | ✓ | | ✓ | | |
| `messages.manage` | Contact messages, collaborations, sponsors | ✓ | ✓ | | ✓ | | |
| `store.manage` | Products, variants, inventory, discount codes | ✓ | ✓ | | | ✓ | |
| `orders.view` | Read orders and order items | ✓ | ✓ | | | ✓ | ✓ |
| `orders.manage` | Fulfilment, shipments, order status | ✓ | ✓ | | | ✓ | |
| `memberships.manage` | Membership plans, benefits, exclusive content | ✓ | ✓ | ✓ | | | |
| `giveaways.manage` | Giveaways, entries, winner draws | ✓ | ✓ | ✓ | | | |
| `newsletter.manage` | Newsletter subscribers and exports | ✓ | ✓ | ✓ | | | |
| `seo.manage` | SEO settings and metadata | ✓ | ✓ | ✓ | | | |
| `translations.manage` | Translations and review status | ✓ | ✓ | ✓ | | | |
| `finance.view` | Financial reports, payments, transactions | ✓ | ✓ | | | | ✓ |
| `finance.refund` | Record and approve refunds | ✓ | | | | | ✓ |

¹ An Administrator may invite and assign only `content_manager`, `booking_manager` and `store_manager`. Only a Super Administrator may grant `admin`, `finance_manager` or `super_admin`.

## Member access (non-staff)

| Resource | Anonymous | Registered User | VIP Member |
| --- | :-: | :-: | :-: |
| Published public content (music, videos, events, products, pages) | Read | Read | Read |
| Own profile, addresses, preferences, consents | | Read and update | Read and update |
| Own bookings, quotations, orders, payments, downloads | | Read | Read |
| Members-only content (`required_tier = 'free'`) | | Read | Read |
| VIP content (`required_tier = 'vip'` or `'all_access'`) | | | Read, per plan |
| Other users' data | | | |
| Any admin function | | | |
