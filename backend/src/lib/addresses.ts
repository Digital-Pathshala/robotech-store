export interface SavedAddress {
  label: string;
  address: string;
}

export class AddressService {
  public static readonly MAX_SAVED_ADDRESSES = 3;

  public parseSavedAddresses(raw?: string | null): SavedAddress[] {
    if (!raw || !raw.trim()) return [];
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          return parsed
            .filter(
              (item): item is SavedAddress =>
                Boolean(item) &&
                typeof item === "object" &&
                typeof (item as SavedAddress).address === "string" &&
                (item as SavedAddress).address.trim().length > 0
            )
            .slice(0, AddressService.MAX_SAVED_ADDRESSES)
            .map((item, idx) => ({
              label:
                typeof item.label === "string" && item.label.trim()
                  ? item.label.trim().slice(0, 40)
                  : `Address ${idx + 1}`,
              address: item.address.trim().slice(0, 300),
            }));
        }
      } catch {
        // Fall through to legacy plain-string handling
      }
    }
    return [{ label: "Default", address: trimmed.slice(0, 300) }];
  }

  public serializeSavedAddresses(list: SavedAddress[]): string | null {
    const cleaned = list
      .map((item, idx) => ({
        label: item.label.trim().slice(0, 40) || `Address ${idx + 1}`,
        address: item.address.trim().slice(0, 300),
      }))
      .filter((item) => item.address.length > 0)
      .slice(0, AddressService.MAX_SAVED_ADDRESSES);

    if (cleaned.length === 0) return null;
    return JSON.stringify(cleaned);
  }
}

export const addressService = new AddressService();
export const MAX_SAVED_ADDRESSES = AddressService.MAX_SAVED_ADDRESSES;
