import { PageHero, Section } from "@/components/ui/Section";
import { RichText } from "@/components/ui/RichText";

export function LegalPage({ title, body, reviewed, updated }: { title: string; body: string; reviewed: boolean; updated: string }) {
  return (
    <>
      <PageHero eyebrow="Legal" title={title} intro={`Last updated: ${updated}`} />
      <Section className="max-w-4xl">
        {!reviewed && (
          <p role="note" className="mb-10 border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            DRAFT — this document is a template prepared for professional legal review. It is not legal advice and must be reviewed by a qualified lawyer (Curaçao and any target markets) before publication.
          </p>
        )}
        <RichText text={body} />
      </Section>
    </>
  );
}
