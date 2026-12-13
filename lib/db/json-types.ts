// Shapes of the JSONB columns (type-only, safe to import from client components).

export type { DeliveryAddress } from '../schemas/delivery';

export type { PriceListItem } from '../clients/price-list';

/**
 * Attachment metadata on order_emails.attachments. `url` is the file's app
 * address (/api/files/email-attachments/...) once it is in storage. Synced
 * emails carry the IMAP part/uid it is downloaded from; sent ones don't.
 */
export interface StoredAttachment {
  name: string;
  contentType: string;
  size: number;
  part?: string;
  uid?: number;
  url: string | null;
}

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
