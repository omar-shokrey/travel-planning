// Full class names, because Tailwind only generates the classes it can read in the source.
const SURFACES = [
  { name: 'bg', className: 'bg-bg' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'surface-subtle', className: 'bg-surface-subtle' },
  { name: 'surface-hover', className: 'bg-surface-hover' },
];

const TEXT_ON_FILL = [
  { name: 'on-ink / ink', className: 'bg-ink text-on-ink' },
  { name: 'on-ink / ink-hover', className: 'bg-ink-hover text-on-ink' },
  {
    name: 'on-champagne / champagne',
    className: 'bg-champagne text-on-champagne',
  },
  {
    name: 'champagne-on / champagne-tint',
    className: 'bg-champagne-tint text-champagne-on',
  },
  { name: 'success', className: 'bg-success-bg text-success' },
  { name: 'warning', className: 'bg-warning-bg text-warning' },
  { name: 'danger', className: 'bg-danger-bg text-danger' },
  {
    name: 'on-danger-fill / danger-fill',
    className: 'bg-danger-fill text-on-danger-fill',
  },
  { name: 'info', className: 'bg-info-bg text-info' },
];

const PHOTOS = [
  { name: 'photo-1', className: 'bg-photo-1' },
  { name: 'photo-2', className: 'bg-photo-2' },
  { name: 'photo-3', className: 'bg-photo-3' },
  { name: 'photo-4', className: 'bg-photo-4' },
  { name: 'photo-5', className: 'bg-photo-5' },
  { name: 'photo-6', className: 'bg-photo-6' },
];

const TYPE = [
  { name: 'Page title', className: 'text-page-title' },
  { name: 'Section heading', className: 'text-section' },
  { name: 'Card title, price', className: 'text-card-title' },
  { name: 'Body', className: 'text-body' },
  { name: 'Small UI, chips', className: 'text-small' },
  { name: 'Caption', className: 'text-caption' },
  { name: 'Field label', className: 'text-caption font-bold' },
];

const SHAPES = [
  { name: 'field, shadow 1', className: 'rounded-field shadow-1' },
  { name: 'chip, shadow 1', className: 'rounded-chip shadow-1' },
  { name: 'card, shadow 2', className: 'rounded-card shadow-2' },
  {
    name: 'listing photo, shadow 2',
    className: 'rounded-t-card rounded-b-photo-bottom shadow-2',
  },
  { name: 'pill, shadow 3', className: 'rounded-pill shadow-3' },
];

const GRID = 'grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5';

export function TokensSection() {
  return (
    <section aria-labelledby="tokens" className="flex flex-col gap-8">
      <h2 id="tokens" className="text-section">
        Design tokens
      </h2>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Surfaces and text</h3>
        <ul className={GRID}>
          {SURFACES.map(({ name, className }) => (
            <li
              key={name}
              className={`flex flex-col gap-1 rounded-card border border-border p-4 ${className}`}
            >
              <span>{name}</span>
              <span className="text-text-2">text-2</span>
              <span className="text-champagne-text">champagne-text</span>
              <span className="mt-2 rounded-field border border-field-border px-3 py-2">
                field-border
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Text on a fill</h3>
        <ul className={GRID}>
          {TEXT_ON_FILL.map(({ name, className }) => (
            <li
              key={name}
              className={`rounded-chip px-4 py-3 text-small ${className}`}
            >
              {name}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Photo placeholders</h3>
        <ul className={GRID}>
          {PHOTOS.map(({ name, className }) => (
            <li key={name} className="flex flex-col gap-2 text-small">
              <span
                className={`h-24 rounded-t-card rounded-b-photo-bottom ${className}`}
              />
              {name}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Type</h3>
        <ul className="flex flex-col gap-3">
          {TYPE.map(({ name, className }) => (
            <li key={name} className={className}>
              {name}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Shape and elevation</h3>
        <ul className={GRID}>
          {SHAPES.map(({ name, className }) => (
            <li
              key={name}
              className={`flex h-24 items-center justify-center bg-surface p-4 text-center text-small ${className}`}
            >
              {name}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col items-start gap-4">
        <h3 className="text-card-title">Focus ring and motion</h3>
        <button
          type="button"
          className="min-h-11 rounded-field bg-ink px-6 text-on-ink transition-colors hover:bg-ink-hover"
        >
          Tab to me
        </button>
      </div>
    </section>
  );
}
