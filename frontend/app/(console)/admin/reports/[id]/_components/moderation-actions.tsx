'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import {
  contentActions,
  type Moderation,
  REPORT_TYPE_LABELS,
  type ReportAction,
  reportActions,
  type ReportStatus,
  type ReportTargetType,
} from '@/lib/admin-reports';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';

/** The button that was pressed: on the report, or directly on the content. */
type Action =
  'dismiss' | 'report-hide' | 'report-delete' | 'show' | 'hide' | 'delete';

/**
 * GEN-10: resolves an open report, and hides, shows or deletes the content
 * itself. `lib/admin-reports.ts` says which actions there are; the API checks
 * each of them again.
 */
export function ModerationActions({
  reportId,
  status,
  targetType,
  targetId,
  moderation,
}: {
  reportId: string;
  status: ReportStatus;
  targetType: ReportTargetType;
  targetId: string;
  /** `null` when the content does not exist any more. */
  moderation: Moderation;
}) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [running, setRunning] = useState<Action | null>(null);
  const [error, setError] = useState<string>();

  const onReport = reportActions(status, moderation);
  const onContent = contentActions(moderation);
  const name = REPORT_TYPE_LABELS[targetType];
  const type = name.toLowerCase();
  const contentPath = `/admin/content/${targetType}/${encodeURIComponent(targetId)}`;

  function ask(action: Action) {
    setError(undefined);
    setConfirming(action);
  }

  async function run(
    action: Action,
    request: () => Promise<unknown>,
    done: string,
  ) {
    setRunning(action);
    setError(undefined);
    try {
      await request();
      toast(done);
    } catch (caught) {
      const { status: code, message } = toApiError(caught);
      if (code !== 404 && code !== 409) {
        // It can be tried again, so the message stays next to the button.
        setError(message);
        setRunning(null);
        return;
      }
      // Someone else was faster: say why, and show how it is now. A toast,
      // because the buttons of the old state are about to go.
      toast(message, 'error');
    }
    setConfirming(null);
    setRunning(null);
    router.refresh();
    // After the dialog has given the focus back to its button.
    requestAnimationFrame(() =>
      document.getElementById('report-title')?.focus(),
    );
  }

  function resolve(action: Action, body: ReportAction, done: string) {
    const dto: Schemas['ResolveReportDto'] = { action: body };
    return run(
      action,
      () => api.patch(`/admin/reports/${encodeURIComponent(reportId)}`, dto),
      done,
    );
  }

  function moderate(
    action: Action,
    next: Schemas['ContentModeration'],
    done: string,
  ) {
    const dto: Schemas['ModerateContentDto'] = { moderation: next };
    return run(action, () => api.patch(contentPath, dto), done);
  }

  /** One action runs at a time; its own button shows the spinner. */
  const stateOf = (action: Action) => ({
    loading: running === action,
    disabled: running !== null,
  });

  return (
    <>
      {error && !confirming && <Notice tone="danger">{error}</Notice>}

      {onReport.length > 0 && (
        <ActionSection
          id="resolve"
          title="Resolve this report"
          description={
            moderation
              ? `Dismissing closes only this report and leaves the ${type} as it is. Hiding or deleting the ${type} also resolves its other open reports.`
              : `Both close the report. The ${type} is already gone.`
          }
        >
          <Button
            variant="secondary"
            {...stateOf('dismiss')}
            onClick={() =>
              void resolve('dismiss', 'dismiss', 'Report dismissed')
            }
          >
            Dismiss report
          </Button>
          {onReport.includes('hide') && (
            <Button
              {...stateOf('report-hide')}
              onClick={() =>
                void resolve(
                  'report-hide',
                  'hide',
                  `Report resolved. The ${type} is hidden.`,
                )
              }
            >
              Hide {type}
            </Button>
          )}
          <Button
            variant="danger"
            disabled={running !== null}
            onClick={() => ask('report-delete')}
          >
            {moderation ? `Delete ${type}` : 'Close as deleted'}
          </Button>
        </ActionSection>
      )}

      {onContent.length > 0 && (
        <ActionSection
          id="moderate"
          title="Change the content directly"
          description={
            moderation === 'hidden'
              ? `Only its author and admins can see the ${type} now. Showing it again does not reopen resolved reports.`
              : `Hiding or deleting the ${type} here also resolves all its open reports. You can show a hidden one again later.`
          }
        >
          {onContent.includes('show') && (
            <Button
              variant="secondary"
              {...stateOf('show')}
              onClick={() =>
                void moderate('show', 'visible', `${name} is visible again`)
              }
            >
              Show again
            </Button>
          )}
          {onContent.includes('hide') && (
            <Button
              variant="secondary"
              {...stateOf('hide')}
              onClick={() =>
                void moderate('hide', 'hidden', `${name} is hidden`)
              }
            >
              Hide
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={running !== null}
            onClick={() => ask('delete')}
          >
            Delete
          </Button>
        </ActionSection>
      )}

      <ConfirmDialog
        open={confirming === 'report-delete'}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          void resolve(
            'report-delete',
            'delete',
            moderation
              ? `Report resolved. The ${type} is deleted.`
              : 'Report closed as deleted',
          )
        }
        title={
          moderation ? `Delete this ${type}?` : 'Close this report as deleted?'
        }
        description={
          moderation
            ? 'Deletes the content and its images. This cannot be undone.'
            : `The ${type} is already gone, so only the report changes. This cannot be undone.`
        }
        confirmLabel={moderation ? `Delete ${type}` : 'Close as deleted'}
        cancelLabel={moderation ? `Keep ${type}` : 'Keep open'}
        pending={running === 'report-delete'}
        error={error}
      />

      <ConfirmDialog
        open={confirming === 'delete'}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          void run(
            'delete',
            () => api.delete(contentPath),
            `${name} is deleted`,
          )
        }
        title={`Delete this ${type}?`}
        description="Deletes the content and its images. This cannot be undone."
        confirmLabel={`Delete ${type}`}
        cancelLabel={`Keep ${type}`}
        pending={running === 'delete'}
        error={error}
      />
    </>
  );
}

function ActionSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="w-full">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={id} className="text-section">
            {title}
          </h2>
          <p className="text-text-2">{description}</p>
        </div>
        <div className="flex flex-wrap gap-3">{children}</div>
      </Card>
    </section>
  );
}
