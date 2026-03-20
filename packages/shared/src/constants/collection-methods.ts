export const COLLECTION_METHODS = ['nfc', 'qr', 'pos_api', 'web_widget', 'manual'] as const;
export type CollectionMethod = typeof COLLECTION_METHODS[number];
