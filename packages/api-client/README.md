# @bonuscard/api-client

TypeScript SDK for the BonusCard loyalty platform API.

## Installation

```bash
npm install @bonuscard/api-client
```

## Quick Start

```ts
import { BonusCardClient, TransactionsApi, CustomersApi, ProgramsApi } from '@bonuscard/api-client';

const client = new BonusCardClient({ apiKey: 'bc_live_...' });

// Transactions
const transactions = new TransactionsApi(client);
await transactions.create({ program_id: '...', customer_id: '...', value: 1 });
const list = await transactions.list({ page: 1, pageSize: 20 });

// Customers
const customers = new CustomersApi(client);
const customer = await customers.getById('customer-uuid');
const cards = await customers.getCards('customer-uuid');

// Programs
const programs = new ProgramsApi(client);
const stats = await programs.getStats('program-uuid');
```

## Configuration

| Option    | Required | Default                        | Description           |
| --------- | -------- | ------------------------------ | --------------------- |
| `apiKey`  | Yes      | -                              | Your BonusCard API key |
| `baseUrl` | No       | `https://api.bonuscard.app`    | API base URL          |
