/**
 * "Print pending labels (N)": things captured offline on this phone have no code
 * until they sync (D112); when the sync engine records the code the server allocated, the thing
 * joins this phone's pending list (offline meta `printPending`). This lists their codes and
 * opens the batch builder for them, one location at a time (a batch belongs to one location).
 * A confirmed print ("Printed OK?") takes them off the list.
 */
import type { SnapThing } from '@kept/shared';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAllLocations } from '@/api/queries';
import { PrinterIcon } from '@/components/icons';
import { IdChip } from '@/components/id-chip';
import { LinkButton, useErrorText } from '@/components/page';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { toast } from '@/components/ui/toast';
import { useLocationName } from '@/lib/labels';
import type { Offline } from '@/offline/open';
import { useOffline, useSyncStatus } from '@/offline/provider';

async function pendingIds(offline: Offline): Promise<string[]> {
  const list = await offline.store.meta('printPending');
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

/** Takes printed things off this phone's pending list, and updates the count. */
export async function forgetPrintPending(offline: Offline | null, thingIds: readonly string[]) {
  if (!offline || thingIds.length === 0) return;
  const list = await pendingIds(offline);
  const next = list.filter((id) => !thingIds.includes(id));
  if (next.length === list.length) return;
  await offline.store.setMeta('printPending', next);
  await offline.engine.refresh();
}

/** Clears this phone's reminder without changing whether any item has printed. */
export async function clearPrintPending(offline: Offline | null) {
  if (!offline) return;
  await offline.store.setMeta('printPending', []);
  await offline.engine.refresh();
}

export function PendingPrompt() {
  const { t } = useLingui();
  const offline = useOffline();
  const status = useSyncStatus();
  const locationName = useLocationName();
  const locations = useAllLocations();
  const count = status?.printPending ?? 0;
  const things = useQuery({
    queryKey: ['labels', 'pending', count],
    queryFn: async () => {
      if (!offline) return [];
      const rows = await Promise.all(
        (await pendingIds(offline)).map((id) => offline.store.thing(id)),
      );
      return rows.filter((r): r is SnapThing => !!r?.shortCode);
    },
    enabled: count > 0 && !!offline,
  });
  const rows = things.data ?? [];
  const confirm = useConfirm();
  const errorText = useErrorText();
  const [clearing, setClearing] = useState(false);
  if (count === 0) return null;
  const byLocation = new Map<string, SnapThing[]>();
  for (const r of rows) byLocation.set(r.locationId, [...(byLocation.get(r.locationId) ?? []), r]);
  const n = rows.length || count;
  return (
    <section
      aria-labelledby="print-pending"
      className="grid gap-3 rounded-[10px] border border-line bg-surface p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="print-pending" className="m-0 flex items-center gap-2 font-semibold text-[15px]">
          <PrinterIcon className="size-5 shrink-0 text-ink-2" />
          <Trans>Print pending labels ({n})</Trans>
        </h2>
        <Button
          size="small"
          variant="ghost"
          isPending={clearing}
          onPress={() =>
            void (async () => {
              const ok = await confirm({
                title: t`Clear pending labels?`,
                body: t`This only removes the reminder on this phone. It does not mark labels as printed.`,
                confirmLabel: t`Clear list`,
              });
              if (!ok) return;
              setClearing(true);
              try {
                await clearPrintPending(offline);
                toast({ title: t`Pending labels cleared`, tone: 'ok' });
              } catch (e) {
                toast({
                  title: t`Couldn't clear the list`,
                  description: errorText(e),
                  tone: 'danger',
                });
              } finally {
                setClearing(false);
              }
            })()
          }
        >
          <Trans>Clear list</Trans>
        </Button>
      </div>
      <p className="m-0 text-small text-ink-2">
        <Trans>
          Things captured on this phone got their IDs when it synced. Print their labels now.
        </Trans>
      </p>
      {[...byLocation].map(([locationId, list]) => {
        const loc = locations.data?.find((l) => l.id === locationId);
        const where = loc ? locationName(loc) : '';
        return (
          <div key={locationId} className="grid gap-2">
            {byLocation.size > 1 ? <div className="text-small font-semibold">{where}</div> : null}
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {list.map((r) => (
                <li key={r.id} className="flex items-center gap-1.5 text-small">
                  <IdChip code={r.shortCode} variant="quiet" />
                  <bdi className="text-ink-2">{r.name ?? t`Unnamed`}</bdi>
                </li>
              ))}
            </ul>
            <LinkButton
              to="/labels"
              search={{ loc: locationId, things: list.map((r) => r.id).join(',') }}
              size="small"
              className="justify-self-start"
            >
              <Trans>Print these</Trans>
            </LinkButton>
          </div>
        );
      })}
    </section>
  );
}
