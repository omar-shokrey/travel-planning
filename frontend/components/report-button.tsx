'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ButtonSize } from '@/components/ui/button-styles';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';
import { textOf, useApiForm } from '@/lib/use-api-form';

/**
 * GEN-09: report a post, a comment, a hotel review or an itinerary once, with
 * a reason. A guest goes to the login page and comes back to `path`.
 */
export function ReportButton({
  targetType,
  targetId,
  label,
  path,
  signedIn,
  size = 'sm',
}: {
  targetType: Schemas['CreateReportDto']['targetType'];
  targetId: string;
  label: string;
  path: string;
  signedIn: boolean;
  size?: ButtonSize;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateReportDto'] = {
      targetType,
      targetId,
      reason: textOf(data, 'reason'),
    };
    await api.post('/reports', body);
    setOpen(false);
    toast('Thank you. An administrator will look at it.');
  });

  return (
    <>
      <Button
        variant="ghost"
        size={size}
        onClick={() =>
          signedIn ? setOpen(true) : router.push(loginPath(path))
        }
      >
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        description="Tell the administrators what is wrong. You can report each item once."
        dismissible={!pending}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label="Reason" error={fieldErrors.reason}>
            {(control) => (
              <Textarea {...control} name="reason" rows={3} maxLength={500} />
            )}
          </Field>
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <Button
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Send report
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
