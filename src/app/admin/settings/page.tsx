import { checkStaff } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { hasPermission, type Permission } from "@/lib/rbac";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { StepUpNotice } from "@/components/admin/ActionForm";
import { SettingsForm, type SettingField } from "@/components/admin/SettingsForm";
import type { FeatureKey } from "@/config/site";
import { saveSetting } from "../actions";

const moduleLabels: Record<FeatureKey, string> = {
  music: "Music", videos: "Videos", events: "Events", booking: "Booking requests", studio: "Studio services", beats: "Beat store",
  shop: "Merchandise shop", membership: "Fan club (free)", exclusive: "Exclusive content", giveaways: "Giveaways", collaborations: "Collaborations", pressKit: "Press kit",
};

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return <section className="mb-8 max-w-xl border border-steel p-5"><h2 className="font-semibold">{title}</h2>{intro && <p className="mb-4 mt-1 text-sm text-smoke">{intro}</p>}{children}</section>;
}

export default async function SettingsAdmin() {
  const check = await checkStaff("dashboard.view");
  if (!check.ok) return <Notice tone="warn">Permission required.</Notice>;
  const can = (p: Permission) => hasPermission(check.user.roles, p);
  if (!can("modules.manage") && !can("settings.manage") && !can("branding.manage")) return <Notice tone="warn">Permission required: settings, modules or branding.</Notice>;
  const s = await getSiteSettings();
  const save = (key: string) => saveSetting.bind(null, key);
  const modules: SettingField[] = (Object.keys(moduleLabels) as FeatureKey[]).map((k) => ({ name: k, label: moduleLabels[k], kind: "boolean", value: s.features[k] }));
  return (
    <>
      <AdminHeader title="Settings" intro="Each save is validated on the server and recorded in the security log. You only see the sections your role can change." />
      {can("modules.manage") && (
        <Section title="Website modules" intro="Turn whole sections of the website on or off. Turning a module off hides its pages and navigation.">
          <SettingsForm action={save("features")} fields={modules} />
        </Section>
      )}
      {can("settings.manage") && (
        <>
          <Section title="Payments and paid membership" intro="Leave both off until a payment provider is contracted and management has approved membership benefits and prices. Changing them needs an authenticator code.">
            <StepUpNotice next="/admin/settings" />
            <div className="mt-3"><SettingsForm action={save("features")} fields={[
              { name: "livePayments", label: "Live online payments", kind: "boolean", value: s.features.livePayments },
              { name: "paidMembership", label: "Paid membership tiers", kind: "boolean", value: s.features.paidMembership },
            ]} /></div>
          </Section>
          <Section title="Currency" intro="Prices are stored in US dollars. XCG amounts are calculated with this rate. Changing it needs an authenticator code.">
            <SettingsForm action={save("currency")} fields={[
              { name: "default", label: "Default currency shown", kind: "select", value: s.currency.default, options: ["USD", "XCG"] },
              { name: "xcgPerUsd", label: "XCG per 1 USD", kind: "number", value: s.currency.xcgPerUsd, step: "0.0001", min: 1, max: 3, help: "Confirm the current official rate before changing." },
            ]} />
          </Section>
          <Section title="Pickup and delivery">
            <SettingsForm action={save("shipping")} fields={[
              { name: "localPickup", label: "Offer local pickup", kind: "boolean", value: s.shipping.localPickup },
              { name: "localPickupAddress", label: "Pickup address", kind: "text", value: s.shipping.localPickupAddress, max: 300 },
              { name: "localDeliveryUsd", label: "Local delivery fee (USD, 0 = confirmed by the team)", kind: "number", value: s.shipping.localDeliveryUsd, step: "0.01", min: 0 },
              { name: "shipsInternationally", label: "Ship internationally", kind: "boolean", value: s.shipping.shipsInternationally },
              { name: "internationalShippingUsd", label: "International shipping fee (USD)", kind: "number", value: s.shipping.internationalShippingUsd, step: "0.01", min: 0 },
            ]} />
          </Section>
        </>
      )}
      {can("branding.manage") && (
        <>
          <Section title="Contact details" intro="Shown on the contact, booking and press pages. Leave empty to hide.">
            {[
              { key: "managementEmail", label: "Management email", kind: "email" as const, value: s.managementEmail },
              { key: "bookingEmail", label: "Booking email", kind: "email" as const, value: s.bookingEmail },
              { key: "whatsapp", label: "WhatsApp number (international format)", kind: "text" as const, value: s.whatsapp },
            ].map((f) => <div key={f.key} className="mb-4"><SettingsForm asRoot action={save(f.key)} fields={[{ name: f.key, label: f.label, kind: f.kind, value: f.value, max: 200 }]} /></div>)}
          </Section>
          <Section title="Social profiles" intro="Only add profiles that belong to FIXERR MUSIC. Links must start with https://.">
            <SettingsForm action={save("socials")} fields={(["instagram", "tiktok", "youtube", "spotify", "appleMusic", "soundcloud"] as const).map((k) => ({ name: k, label: k, kind: "url" as const, value: s.socials[k] ?? "", max: 300 }))} />
          </Section>
        </>
      )}
    </>
  );
}
