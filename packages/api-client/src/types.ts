/**
 * Re-export relevant types from @bonuscard/shared for convenience.
 * Consumers of the SDK can import these directly from @bonuscard/api-client.
 */
export type {
  // API types
  ApiResponse,
  ApiError,
  PaginatedResponse,
  ApiKeyScope,

  // Database entities
  Profile,
  Business,
  LoyaltyProgram,
  CustomerCard,
  LoyaltyEvent,
  Reward,
  NfcTag,
  QrConfig,

  // Business types
  CreateBusinessInput,
  UpdateBusinessInput,
  BusinessWithPrograms,

  // Customer types
  CustomerProfile,
  CustomerCardWithProgram,
  StampCollection,

  // Collection types
  CollectionMethod,
  CollectionEvent,
  CollectionResult,

  // Subscription types
  SubscriptionTier,
  TierLimits,
  SubscriptionStatus,
} from '@bonuscard/shared';
