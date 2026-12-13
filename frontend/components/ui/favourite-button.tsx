import { Heart } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from './icon-button';

interface FavouriteButtonProps extends Omit<
  ComponentProps<typeof IconButton>,
  'label' | 'variant' | 'children'
> {
  saved: boolean;
  /** What is saved, so a page with many hearts reads well: "Nile View Hotel". */
  itemName: string;
}

/** The heart on a photo. The page that uses it owns the saved state (BON-02). */
export function FavouriteButton({
  saved,
  itemName,
  ...props
}: FavouriteButtonProps) {
  return (
    <IconButton
      {...props}
      variant="raised"
      label={`Save ${itemName}`}
      aria-pressed={saved}
    >
      <Heart className={cn('size-5', saved && 'fill-champagne')} aria-hidden />
    </IconButton>
  );
}
