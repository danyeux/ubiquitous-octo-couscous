export type ActivityEvent = {
  id: string;
  type: 'collection' | 'redeem';
  visitType: 'first_visit' | 'return_visit' | null;
  source: 'qr' | 'nfc' | null;
  value: number;
  created_at: string;
  card:
    | {
        is_anonymous: boolean;
        customer: { email: string; full_name: string | null } | null;
      }
    | null;
};
