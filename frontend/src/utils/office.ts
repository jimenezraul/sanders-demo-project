import { stegaClean } from "@sanity/client/stega";
import type { Office } from "./sanity";

/** The address on one line, with links to Google Maps made from it */
export function officeLocation(office: Office) {
  const region = [office.state, office.zip].filter(Boolean).join(" ");
  const address = [office.street, office.city, region].filter(Boolean).join(", ");
  const query = encodeURIComponent(stegaClean(address));
  return {
    address,
    directions: stegaClean(office.mapUrl) || `https://www.google.com/maps/search/?api=1&query=${query}`,
    map: `https://maps.google.com/maps?q=${query}&z=15&output=embed`,
  };
}
