import { RemovedToastProvider } from './_components/removed-toast';

/**
 * Removing the last favourite of a page opens the page before it, and that
 * renders `page.tsx` anew. The toast with "Undo" must outlive that, so it is
 * here.
 */
export default function FavouritesLayout({
  children,
}: LayoutProps<'/favourites'>) {
  return <RemovedToastProvider>{children}</RemovedToastProvider>;
}
