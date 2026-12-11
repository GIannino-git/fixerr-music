import { checkStaff } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { hasPermission } from "@/lib/rbac";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { saveSetting } from "../actions";

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return <section className="mb-8 max-w-2xl border border-steel p-5"><h2 className="font-semibold">{title}</h2>{intro && <p className="mb-4 mt-1 text-sm text-smoke">{intro}</p>}{children}</section>;
}

/** Homepage text, biography and SEO defaults. Text in [square brackets] is a placeholder and is not published. */
export default async function ContentAdmin() {
  const check = await checkStaff("dashboard.view");
  if (!check.ok) return <Notice tone="warn">Permission required.</Notice>;
  const canContent = hasPermission(check.user.roles, "content.manage");
  const canSeo = hasPermission(check.user.roles, "seo.manage");
  if (!canContent && !canSeo) return <Notice tone="warn">Permission required: content or SEO.</Notice>;
  const s = await getSiteSettings();
  const save = (key: string) => saveSetting.bind(null, key);
  const one = (key: string, label: string, value: string, kind: "text" | "textarea", max: number, help?: string) => (
    <div className="mb-5"><SettingsForm asRoot action={save(key)} fields={[{ name: key, label, kind, value, max, help }]} /></div>
  );
  return (
    <>
      <AdminHeader title="Website content" intro="Only publish facts management has confirmed. Anything still in [square brackets] is treated as a placeholder and hidden from visitors." />
      {canContent && (
        <>
          <Section title="Homepage">
            {one("heroHeadline", "Headline", s.heroHeadline, "text", 160)}
            {one("heroSubheadline", "Subheadline", s.heroSubheadline, "text", 300, "Leave empty to show the headline alone.")}
          </Section>
          <Section title="Biography" intro="Shown on the About page and in the press kit.">
            {one("shortBio", "Approved biography", s.shortBio, "textarea", 4000)}
          </Section>
          <Section title="Latest video">
            {one("latestVideoYoutubeId", "YouTube video ID (11 characters)", s.latestVideoYoutubeId, "text", 11, "From the official FIXERR channel only.")}
          </Section>
        </>
      )}
      {canSeo && (
        <Section title="Search and sharing" intro="Default title and description for search engines and link previews. Search engines only index the site once ALLOW_INDEXING is set at launch.">
          <SettingsForm action={save("seo")} fields={[
            { name: "title", label: "Default title (max 70 characters)", kind: "text", value: s.seo?.title ?? "", max: 70 },
            { name: "description", label: "Default description (max 160 characters)", kind: "textarea", value: s.seo?.description ?? "", max: 160 },
          ]} />
        </Section>
      )}
    </>
  );
}
