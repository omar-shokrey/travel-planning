import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { ListingCard } from '@/components/ui/listing-card';
import { CITIES } from '@/lib/api/mocks/cities';
import { HomeSearch } from './_components/home-search';

const DESTINATIONS_SHOWN = 4;

/** The home page (GEN-14). It is static: nothing on it depends on the visitor. */
export default function HomePage() {
  return (
    <>
      <section className="flex flex-col gap-6 bg-surface-subtle px-gutter py-12">
        <h1 className="text-page-title">Where do you want to go?</h1>
        <HomeSearch />
      </section>

      <div className="flex flex-col gap-12 px-gutter py-12">
        <section aria-labelledby="destinations" className="flex flex-col gap-6">
          <h2 id="destinations" className="text-section">
            Find a hotel by city
          </h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {CITIES.slice(0, DESTINATIONS_SHOWN).map((city) => (
              <ListingCard
                key={city.id}
                href={`/hotels?cityId=${city.id}`}
                title={city.name}
                photoUrl={null}
                meta={city.countryName}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="ideas" className="flex flex-col gap-6">
          <h2 id="ideas" className="text-section">
            Plan the rest of your trip
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <Idea
              title="Itineraries"
              text="See day-by-day plans that other travellers made public."
              href="/itineraries"
              action="Browse itineraries"
            />
            <Idea
              title="Blog"
              text="Read stories and tips from people who have been there."
              href="/blog"
              action="Read the blog"
            />
          </div>
        </section>
      </div>
    </>
  );
}

function Idea({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: string;
  href: string;
  action: string;
}) {
  return (
    <Card className="flex flex-col items-start gap-2">
      <h3 className="text-card-title">{title}</h3>
      <p className="text-text-2">{text}</p>
      <LinkButton href={href} variant="secondary" className="mt-2">
        {action}
      </LinkButton>
    </Card>
  );
}
