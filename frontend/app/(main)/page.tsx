import Image, { type StaticImageData } from 'next/image';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { ListingCard } from '@/components/ui/listing-card';
import { CITIES } from '@/lib/api/mocks/cities';
import cairo from '@/public/images/cities/cairo.webp';
import dubai from '@/public/images/cities/dubai.webp';
import london from '@/public/images/cities/london.webp';
import newYork from '@/public/images/cities/new-york.webp';
import blog from '@/public/images/home/blog.webp';
import hero from '@/public/images/home/hero.webp';
import itineraries from '@/public/images/home/itineraries.webp';
import { HomeSearch } from './_components/home-search';

const DESTINATIONS_SHOWN = 4;

/** By the id of the city. A city without a photo shows a tint. */
const CITY_PHOTOS: Record<string, StaticImageData | undefined> = {
  cairo,
  dubai,
  london,
  new_york: newYork,
};

/** The home page (GEN-14). It is static: nothing on it depends on the visitor. */
export default function HomePage() {
  return (
    <>
      <section className="relative isolate flex flex-col gap-6 px-gutter py-12 lg:py-24">
        <Image
          src={hero}
          alt="Hills in the morning mist at sunrise"
          fill
          preload
          placeholder="blur"
          sizes="100vw"
          className="-z-10 object-cover"
        />
        {/* Strong behind the title, so it stays readable in both schemes. */}
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-bg/80 from-40% to-bg/10" />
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
                photo={CITY_PHOTOS[city.id]}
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
              photo={itineraries}
              alt="Compass on an old map"
              title="Itineraries"
              text="See day-by-day plans that other travellers made public."
              href="/itineraries"
              action="Browse itineraries"
            />
            <Idea
              photo={blog}
              alt="Open notebook and a pen on a desk"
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
  photo,
  alt,
  title,
  text,
  href,
  action,
}: {
  photo: StaticImageData;
  alt: string;
  title: string;
  text: string;
  href: string;
  action: string;
}) {
  return (
    <Card className="flex flex-col items-start gap-2">
      <Image
        src={photo}
        alt={alt}
        placeholder="blur"
        sizes="(width < 46.5rem) 100vw, 50vw"
        className="mb-2 aspect-[2/1] w-full rounded-field object-cover"
      />
      <h3 className="text-card-title">{title}</h3>
      <p className="text-text-2">{text}</p>
      <LinkButton href={href} variant="secondary" className="mt-2">
        {action}
      </LinkButton>
    </Card>
  );
}
