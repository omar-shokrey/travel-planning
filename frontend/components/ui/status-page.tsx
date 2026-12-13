import Image, { type StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { Logo } from './logo';

interface StatusPageProps {
  title: string;
  /** One or two lines: what happened and what to do next. */
  description: string;
  /** One or two `LinkButton`s. */
  actions: ReactNode;
  /** A small photo above the title, imported from `public/`. */
  image?: StaticImageData;
}

/** A whole page with one message, such as "Page not found". */
export function StatusPage({
  title,
  description,
  actions,
  image,
}: StatusPageProps) {
  return (
    <div className="flex min-h-dvh flex-col px-gutter">
      <header className="flex h-header items-center">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-2 pb-header text-center">
        {image && (
          <Image
            src={image}
            // Decoration: the title below it says what happened.
            alt=""
            placeholder="blur"
            sizes="20rem"
            className="mb-4 aspect-[4/3] w-full max-w-xs rounded-card object-cover"
          />
        )}
        <h1 className="text-page-title">{title}</h1>
        <p className="max-w-prose text-text-2">{description}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {actions}
        </div>
      </main>
    </div>
  );
}
