import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format-money';

interface PriceProps {
  /** Whole minor units, as the API sends it: 52500 is $525.00. */
  amount: number;
  /** The currency the API sent with the amount. */
  currency: string;
  /** What the price covers, for example "per night". */
  per?: string;
  className?: string;
}

export function Price({ amount, currency, per, className }: PriceProps) {
  return (
    <span className={cn('tabular-nums', className)}>
      <span className="font-semibold">{formatMoney(amount, currency)}</span>
      {per && <span className="font-normal text-text-2"> {per}</span>}
    </span>
  );
}
