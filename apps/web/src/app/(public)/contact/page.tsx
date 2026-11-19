import Link from "next/link";

import {
  Alert,
  buttonVariants,
  Card,
  FormField,
  Input,
  Textarea,
} from "@orbitcrm/ui";

import { PreviewForm } from "@/components/shared/preview-form";
import { PageHero } from "@/features/marketing/components/page-hero";

export default function ContactPage() {
  return (
    <>
      <PageHero
        description="Questions about the product, the implementation stages, or a future pilot can be drafted here. Delivery is not connected in this preview build."
        eyebrow="Contact"
        title="Talk to the OrbitCRM team"
      />

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              What happens with this form
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              The form is a layout preview. It does not send messages, store submissions, or
              create a lead. A contact endpoint and delivery policy will be added in a later
              stage.
            </p>

            <Alert className="mt-6" title="No delivery endpoint" variant="warning">
              Submitting is disabled. Do not enter sensitive or personal information.
            </Alert>

            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-sm font-semibold text-slate-900">Useful details to prepare</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                <li>Your team size and the customer data you manage today.</li>
                <li>The workflow that currently causes the most friction.</li>
                <li>Whether you are exploring a pilot or a replacement for an existing CRM.</li>
              </ul>
            </div>

            <p className="mt-6 text-sm text-slate-600">
              Review{" "}
              <Link className="font-medium text-brand-700 underline-offset-4 hover:underline" href="/features">
                the feature catalogue
              </Link>{" "}
              for the current product scope.
            </p>
          </div>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-slate-900">Message preview</h2>
            <p className="mt-1 text-sm text-slate-600">
              Fields are editable for layout review only.
            </p>

            <PreviewForm className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField htmlFor="contact-name" label="Name" required>
                  <Input autoComplete="name" id="contact-name" name="name" placeholder="Your name" />
                </FormField>
                <FormField htmlFor="contact-email" label="Work email" required>
                  <Input
                    autoComplete="email"
                    id="contact-email"
                    name="email"
                    placeholder="you@company.com"
                    type="email"
                  />
                </FormField>
              </div>
              <FormField htmlFor="contact-company" label="Company">
                <Input
                  autoComplete="organization"
                  id="contact-company"
                  name="company"
                  placeholder="Company name"
                />
              </FormField>
              <FormField
                hint="Do not include customer records or credentials."
                htmlFor="contact-message"
                label="How can we help?"
                required
              >
                <Textarea
                  id="contact-message"
                  name="message"
                  placeholder="Describe the workflow you want to improve."
                  rows={5}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                <button
                  className={buttonVariants({ variant: "primary" })}
                  disabled
                  title="Contact delivery is not connected yet"
                  type="button"
                >
                  Send message
                </button>
                <span className="text-xs text-slate-500">Delivery is not connected.</span>
              </div>
            </PreviewForm>
          </Card>
        </div>
      </section>
    </>
  );
}
