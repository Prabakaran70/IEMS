/**
 * Haversine distance calculator to measure geodesic distance in meters between two coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c); // Distance in integer meters
}

/**
 * Reverse geocodes latitude & longitude into a human-readable physical location address.
 * Uses OpenStreetMap Nominatim and BigDataCloud free APIs with zero key requirements.
 */
export async function reverseGeocode(
  lat: number,
  lon: number
): Promise<string> {
  // 0. Try Google Maps Geocoding API if configured
  if (process.env.GOOGLE_MAPS_API_KEY) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${process.env.GOOGLE_MAPS_API_KEY}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.results && data.results.length > 0) {
          return data.results[0].formatted_address;
        }
      }
    } catch (err) {
      console.warn("Google Geocoding failed, trying OSM fallback:", err);
    }
  }

  // 1. Try OpenStreetMap Nominatim
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
      {
        headers: {
          "User-Agent": "ApexHRMS/1.0",
          "Accept-Language": "en",
        },
        signal: AbortSignal.timeout(4000),
      }
    );

    if (res.ok) {
      const data = await res.json();
      if (data?.display_name) {
        // Return a clean, concise address (road, suburb, city, state, postcode)
        const addr = data.address;
        if (addr) {
          const parts = [
            addr.amenity || addr.building || addr.shop || addr.office,
            addr.road || addr.street,
            addr.suburb || addr.neighbourhood || addr.village,
            addr.city || addr.town || addr.county,
            addr.state,
            addr.postcode,
          ].filter(Boolean);

          if (parts.length >= 2) {
            return parts.join(", ");
          }
        }
        return data.display_name;
      }
    }
  } catch (err) {
    console.warn("Primary reverse geocode failed, trying fallback:", err);
  }

  // 2. Fallback to BigDataCloud Free Reverse Geocode
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
      { signal: AbortSignal.timeout(3000) }
    );

    if (res.ok) {
      const data = await res.json();
      const parts = [
        data.locality,
        data.city,
        data.principalSubdivision,
        data.postcode,
      ].filter(Boolean);

      if (parts.length > 0) {
        return Array.from(new Set(parts)).join(", ");
      }
    }
  } catch (err) {
    console.warn("Secondary reverse geocode failed:", err);
  }

  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}

