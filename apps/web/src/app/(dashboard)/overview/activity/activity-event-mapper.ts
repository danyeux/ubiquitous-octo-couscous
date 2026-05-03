import type { ActivityEvent } from './activity-types';

export type ActivityRow = {
  event_id: string;
  type: ActivityEvent['type'];
  visit_type: ActivityEvent['visitType'];
  source: string | null;
  value: number;
  created_at: string;
  customer_email: string | null;
  customer_full_name: string | null;
  is_anonymous: boolean;
  total_count?: number;
};

export function mapActivityRows(rows: ActivityRow[]): ActivityEvent[] {
  return rows.map((event) => ({
    id: event.event_id,
    type: event.type,
    visitType: event.visit_type,
    source: event.source === 'qr' || event.source === 'nfc' ? event.source : null,
    value: event.value,
    created_at: event.created_at,
    card: {
      is_anonymous: event.is_anonymous,
      customer:
        event.customer_email || event.customer_full_name
          ? {
              email: event.customer_email ?? '',
              full_name: event.customer_full_name,
            }
          : null,
    },
  }));
}
