export type CollectionMethod = 'nfc' | 'qr' | 'pos_api' | 'web_widget' | 'manual';

export type CollectionEvent = {
  method: CollectionMethod;
  program_id: string;
  customer_id: string;
  value: number;
  timestamp: string;
  metadata: {
    nfc_uid?: string;
    nfc_counter?: number;
    nfc_cmac?: string;
    qr_code?: string;
    totp_code?: string;
    api_key_id?: string;
    widget_origin?: string;
    operator_id?: string;
  };
};

export type CollectionResult = {
  success: boolean;
  event_id?: string;
  card_id?: string;
  stamps_collected?: number;
  points_balance?: number;
  reward_granted?: boolean;
  reward_code?: string;
  error?: string;
};
