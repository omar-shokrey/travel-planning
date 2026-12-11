import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/ui/site-footer';
import { SiteHeader } from '@/components/ui/site-header';
import { DemoAccount } from './_components/demo-account';
import { DisplaySection } from './_components/display-section';
import { FeedbackSection } from './_components/feedback-section';
import { FormsSection } from './_components/forms-section';
import { LayoutSection } from './_components/layout-section';
import { TokensSection } from './_components/tokens-section';

export const metadata: Metadata = { title: 'UI kit' };

/** The design system on one page, for development only. */
export default function UiKitPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <>
      <SiteHeader>
        <DemoAccount />
      </SiteHeader>
      <main id="content" className="flex flex-col gap-12 px-gutter py-8">
        <h1 className="text-page-title">UI kit</h1>
        <TokensSection />
        <FormsSection />
        <DisplaySection />
        <FeedbackSection />
        <LayoutSection />
      </main>
      <SiteFooter />
    </>
  );
}
