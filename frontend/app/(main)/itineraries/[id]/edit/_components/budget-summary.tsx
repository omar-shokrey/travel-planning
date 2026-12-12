import { Price } from '@/components/ui/price';
import { TableShell } from '@/components/ui/table-shell';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';
import { SUMMARY_CATEGORIES, cityName } from './labels';

type Summary = Schemas['BudgetSummaryResponseDto'];
type Money = Schemas['MoneyResponseDto'];

/** Amounts in several currencies, as entered: "EGP 450.00 + $20.00". */
function Amounts({ amounts }: { amounts: Money[] }) {
  if (amounts.length === 0) return <span className="text-text-2">None</span>;
  return (
    <span>
      {amounts.map((money, index) => (
        <span key={money.currency}>
          {index > 0 && ' + '}
          <Price amount={money.amount} currency={money.currency} />
        </span>
      ))}
    </span>
  );
}

function Converted({ money }: { money?: Money | null }) {
  return money ? (
    <Price amount={money.amount} currency={money.currency} />
  ) : (
    <span className="text-text-2">No rate</span>
  );
}

/** ITN-14 (totals by category and by day) and ITN-18 (in my currency). */
export function BudgetSummary({ summary }: { summary: Summary }) {
  const { conversion } = summary;
  const yours = conversion?.currency;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-card-title">
          Total:{' '}
          {summary.converted ? (
            <Price
              amount={summary.converted.amount}
              currency={summary.converted.currency}
            />
          ) : (
            <Amounts amounts={summary.total} />
          )}
        </p>
        {summary.converted && summary.total.length > 0 && (
          <p className="text-small text-text-2">
            As entered: <Amounts amounts={summary.total} />
          </p>
        )}
        <p className="text-small text-text-2">
          {conversion
            ? `In ${conversion.currency}, your currency, at the exchange rates of ${formatDate(conversion.rateDate)}.`
            : 'No exchange rates yet, so the totals stay in the currencies entered.'}
          {conversion &&
            conversion.missingCurrencies.length > 0 &&
            ` No rate for ${conversion.missingCurrencies.join(', ')}.`}
        </p>
      </div>

      <TableShell label="Budget by category">
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">As entered</th>
            {yours && <th scope="col">In {yours}</th>}
          </tr>
        </thead>
        <tbody>
          {summary.byCategory.map((line) => (
            <tr key={line.category}>
              <th scope="row" className="font-semibold">
                {SUMMARY_CATEGORIES[line.category]}
              </th>
              <td>
                <Amounts amounts={line.total} />
              </td>
              {yours && (
                <td>
                  <Converted money={line.converted} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </TableShell>

      {summary.byDay.length > 0 && (
        <TableShell label="Budget by day">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">As entered</th>
              {yours && <th scope="col">In {yours}</th>}
            </tr>
          </thead>
          <tbody>
            {summary.byDay.map((line) => (
              <tr key={line.dayId}>
                <th scope="row" className="font-semibold whitespace-nowrap">
                  Day {line.dayNumber} · {cityName(line.cityId)}
                </th>
                <td>
                  <Amounts amounts={line.total} />
                </td>
                {yours && (
                  <td>
                    <Converted money={line.converted} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </div>
  );
}
