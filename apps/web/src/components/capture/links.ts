/**
 * Links into Capture from elsewhere (routes/_app/capture.tsx reads them).
 *
 * `captureLabelSearch(thingId)`: LABEL mode on that thing, every LABEL shot attached to it
 * (`attachToThingId`) in its location, so the server reads it there (step 5: a vehicle's
 * registration card becomes a suggested document, T10/T22). Use it as
 * `<Link to="/capture" search={captureLabelSearch(id)}>` or `navigate({to: '/capture', search})`;
 * `captureLabelHref(thingId)` is the same as a plain URL.
 */
import { useQuery } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { inventoryApi, inventoryKeys } from '@/api/inventory/queries';
import { useAllLocations } from '@/api/queries';
import { locationIdOf, useAddress } from '@/lib/address';

export const captureLabelSearch = (thingId: string) => ({ label: thingId });

export const captureLabelHref = (thingId: string) =>
  `/capture?label=${encodeURIComponent(thingId)}`;

/** ROOM mode into a place (#194): "Fill from photos", "Photograph this room". */
export const captureRoomSearch = (placeId: string) => ({ mode: 'room' as const, place: placeId });

export type CaptureLinkSearch = {
  location?: string;
  place?: string;
  into?: string;
};

/** Capture from the location, place or container currently open. */
export function useContextualCaptureSearch(): CaptureLinkSearch {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const locations = useAllLocations();
  const parts = pathname.split('/').filter(Boolean);
  const [kind, param] = parts.length === 2 ? parts : [];
  const place = useAddress('place', param ?? '', kind === 'p');
  const thing = useAddress('thing', param ?? '', kind === 't');
  const thingId = thing.status === 'ready' ? thing.id : '';
  const thingView = useQuery({
    queryKey: inventoryKeys.things.detail(thingId),
    queryFn: () => inventoryApi.thing(thingId),
    enabled: false,
  });
  if (kind === 'loc') {
    const id = locationIdOf(param ?? '', locations.data);
    return id ? { location: id } : {};
  }
  if (kind === 'p') {
    return place.status === 'ready' ? { place: place.id } : {};
  }
  if (kind === 't') {
    return thingView.data?.isContainer ? { into: thingView.data.id } : {};
  }
  return {};
}
