import * as customer from "./customer";
import * as staff from "./staff";
import type { EmailLocale, RenderedEmail } from "./layout";

export type { EmailLocale, RenderedEmail, EmailBlock, EmailContent } from "./layout";
export { renderEmail, cleanSubject, safeUrl } from "./layout";
export type * from "./customer";
export type * from "./staff";

/** Every transactional template, by name. Each returns { subject, text, html }. */
export const emailTemplates = {
  welcome: customer.welcome,
  contactReceived: customer.contactReceived,
  bookingReceived: customer.bookingReceived,
  bookingStatusChanged: customer.bookingStatusChanged,
  orderReceived: customer.orderReceived,
  orderStatusChanged: customer.orderStatusChanged,
  membershipRequestReceived: customer.membershipRequestReceived,
  membershipActivated: customer.membershipActivated,
  membershipCancelled: customer.membershipCancelled,
  passwordChanged: customer.passwordChanged,
  emailChangeRequested: customer.emailChangeRequested,
  accountDeleted: customer.accountDeleted,
  newsletterConfirm: customer.newsletterConfirm,
  staffInvitation: staff.staffInvitation,
  adminAlert: staff.adminAlert,
} as const;

export type EmailTemplateName = keyof typeof emailTemplates;
export type EmailTemplateData<N extends EmailTemplateName> = Parameters<(typeof emailTemplates)[N]>[0];

export function renderTemplate<N extends EmailTemplateName>(name: N, data: EmailTemplateData<N>, locale: EmailLocale = "en"): RenderedEmail {
  const fn = emailTemplates[name] as (d: EmailTemplateData<N>, l: EmailLocale) => RenderedEmail;
  return fn(data, locale);
}
