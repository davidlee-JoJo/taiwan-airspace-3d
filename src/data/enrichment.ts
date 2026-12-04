export interface RouteInfo {
  airline: string | null;
  origin: string | null;
  destination: string | null;
  originName: string | null;
  destinationName: string | null;
}

export interface PhotoInfo {
  thumbnail: string;
  link: string;
  photographer: string | null;
}

const routeCache = new Map<string, Promise<RouteInfo | null>>();
const photoCache = new Map<string, Promise<PhotoInfo | null>>();

export function fetchRoute(callsign: string): Promise<RouteInfo | null> {
  const key = callsign.trim().toUpperCase();
  if (!key) return Promise.resolve(null);

  const cached = routeCache.get(key);
  if (cached) return cached;

  const request = (async (): Promise<RouteInfo | null> => {
    const response = await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(key)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      response?: {
        flightroute?: {
          airline?: { name?: string };
          origin?: { iata_code?: string; municipality?: string; name?: string };
          destination?: { iata_code?: string; municipality?: string; name?: string };
        };
      };
    };
    const route = payload.response?.flightroute;
    if (!route) return null;
    return {
      airline: route.airline?.name ?? null,
      origin: route.origin?.iata_code ?? null,
      destination: route.destination?.iata_code ?? null,
      originName: route.origin?.municipality ?? route.origin?.name ?? null,
      destinationName: route.destination?.municipality ?? route.destination?.name ?? null,
    };
  })().catch(() => {
    routeCache.delete(key);
    return null;
  });

  routeCache.set(key, request);
  return request;
}

export function fetchPhoto(hex: string): Promise<PhotoInfo | null> {
  const key = hex.trim().toLowerCase();
  if (!key) return Promise.resolve(null);

  const cached = photoCache.get(key);
  if (cached) return cached;

  const request = (async (): Promise<PhotoInfo | null> => {
    const response = await fetch(`https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(key)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      photos?: Array<{
        thumbnail?: { src?: string };
        thumbnail_large?: { src?: string };
        link?: string;
        photographer?: string;
      }>;
    };
    const photo = payload.photos?.[0];
    const thumbnail = photo?.thumbnail_large?.src ?? photo?.thumbnail?.src;
    if (!thumbnail) return null;
    return {
      thumbnail,
      link: photo?.link ?? `https://www.planespotters.net/hex/${key.toUpperCase()}`,
      photographer: photo?.photographer ?? null,
    };
  })().catch(() => {
    photoCache.delete(key);
    return null;
  });

  photoCache.set(key, request);
  return request;
}
