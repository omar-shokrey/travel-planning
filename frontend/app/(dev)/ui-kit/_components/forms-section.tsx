import { Heart, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio, RadioGroup } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const ROW = 'flex flex-wrap items-center gap-4';
const GRID = 'grid gap-6 md:grid-cols-2 lg:grid-cols-3';

export function FormsSection() {
  return (
    <section aria-labelledby="forms" className="flex flex-col gap-8">
      <h2 id="forms" className="text-section">
        Buttons and forms
      </h2>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Button</h3>
        <div className={ROW}>
          <Button>Book flight</Button>
          <Button variant="secondary">Save draft</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Cancel booking</Button>
        </div>
        <div className={ROW}>
          <Button size="sm">Apply</Button>
          <Button size="sm" variant="secondary">
            Edit
          </Button>
          <Button size="sm" variant="ghost">
            Clear
          </Button>
          <Button size="sm" variant="danger">
            Delete
          </Button>
        </div>
        <div className={ROW}>
          <Button loading>Saving</Button>
          <Button loading variant="secondary">
            Saving
          </Button>
          <Button disabled>Unavailable</Button>
          <Button disabled variant="secondary">
            Unavailable
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Link button and icon button</h3>
        <div className={ROW}>
          <LinkButton href="/">Go to home</LinkButton>
          <LinkButton href="/" variant="secondary">
            Go to home
          </LinkButton>
          <IconButton label="Open menu">
            <Menu className="size-5" />
          </IconButton>
          <IconButton label="Close">
            <X className="size-5" />
          </IconButton>
          <IconButton label="Save to favourites" variant="raised">
            <Heart className="size-5" />
          </IconButton>
          <IconButton label="Save to favourites, unavailable" disabled>
            <Heart className="size-5" />
          </IconButton>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Fields</h3>
        <div className={GRID}>
          <Field label="Full name">
            {(control) => <Input {...control} autoComplete="off" />}
          </Field>
          <Field label="Phone number" hint="Include the country code" optional>
            {(control) => (
              <Input
                {...control}
                type="tel"
                autoComplete="off"
                placeholder="+20 10 1234 5678"
              />
            )}
          </Field>
          <Field
            label="Email"
            error="Enter an email address like name@example.com"
          >
            {(control) => (
              <Input {...control} autoComplete="off" defaultValue="sara@" />
            )}
          </Field>
          <Field label="Cabin">
            {(control) => (
              <Select {...control} defaultValue="economy">
                <option value="economy">Economy</option>
                <option value="business">Business</option>
                <option value="first">First</option>
              </Select>
            )}
          </Field>
          <Field label="Country" error="Choose a country">
            {(control) => (
              <Select {...control} defaultValue="">
                <option value="" disabled>
                  Choose a country
                </option>
                <option value="EG">Egypt</option>
              </Select>
            )}
          </Field>
          <Field label="Booking reference" hint="You cannot change this">
            {(control) => (
              <Input {...control} disabled defaultValue="TRV-1042" />
            )}
          </Field>
          <Field label="Review" hint="Up to 1,000 characters" optional>
            {(control) => <Textarea {...control} />}
          </Field>
          <Field label="Reason" error="Write a reason for the report">
            {(control) => <Textarea {...control} />}
          </Field>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Checkbox and radio</h3>
        <div className={GRID}>
          <div>
            <Checkbox label="Free cancellation" defaultChecked />
            <Checkbox label="Breakfast included" />
            <Checkbox label="Sold out" disabled />
          </div>
          <Checkbox
            label="I accept the terms and the privacy policy"
            error="Accept the terms to create an account"
          />
          <RadioGroup legend="Trip type">
            <Radio name="trip" value="return" label="Return" defaultChecked />
            <Radio name="trip" value="one-way" label="One way" />
            <Radio name="trip" value="multi" label="Multi-city" disabled />
          </RadioGroup>
        </div>
      </div>
    </section>
  );
}
