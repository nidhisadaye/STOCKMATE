import type { ModuleKey, Row } from './data';

const API = '/api/auth';

const resourcePath: Record<ModuleKey, string> = {
  Products: 'products',
  Categories: 'categories',
  Suppliers: 'suppliers',
  Customers: 'customers',
  Employees: 'employees',
  'Dairy Products': 'dairy-products',
  'Purchase Items': 'purchase-items',
  Sales: 'sales',
  'Sale Items': 'sale-items',
  Payments: 'payments',
  Warehouses: 'warehouses',
  'Stock Transactions': 'stock-transactions',
};

const autoIdFields = new Set([
  'category_id',
  'supplier_id',
  'purchase_item_id',
  'sale_id',
  'TransactionID',
]);

export type DashboardSummary = {
  inventory_value: number | string;
  units_in_stock: number;
  low_stock_count: number;
  sales_total: number | string;
  product_count: number;
  category_count: number;
};

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function responseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorMessage(body: unknown, status: number): string {
  if (typeof body === 'string') return body;
  if (!isRow(body)) return `Inventory request failed (${status}).`;
  const detail = body.detail;
  if (typeof detail === 'string') return detail;
  const messages = Object.entries(body)
    .map(([field, value]) => {
      const text = Array.isArray(value) ? value.join(' ') : String(value);
      return `${field}: ${text}`;
    })
    .join(' ');
  return messages || `Inventory request failed (${status}).`;
}

async function csrfToken(): Promise<string> {
  const response = await fetch(`${API}/csrf/`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to prepare a secure inventory request.');
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith('csrftoken='))
    ?.slice('csrftoken='.length);
  if (!cookie) throw new Error('Could not get a CSRF token for the inventory request.');
  return decodeURIComponent(cookie);
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (unsafe) headers['X-CSRFToken'] = await csrfToken();
  const response = await fetch(`${API}/${path}`, {
    method,
    credentials: 'include',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await responseBody(response);
  if (!response.ok) throw new Error(errorMessage(result, response.status));
  return result as T;
}

export async function fetchInventory(): Promise<Record<ModuleKey, Row[]>> {
  const entries = await Promise.all(
    (Object.entries(resourcePath) as [ModuleKey, string][]).map(async ([key, path]) => {
      const result: unknown = await request(`inventory/${path}/`);
      if (!Array.isArray(result) || !result.every(isRow)) {
        throw new Error(`The server returned invalid ${key.toLowerCase()} data.`);
      }
      return [key, result] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<ModuleKey, Row[]>;
}

function migrationRow(key: ModuleKey, row: Row): Row {
  const copy = { ...row };
  if (key === 'Purchase Items' && typeof copy.purchase_id === 'string') {
    const reference = copy.purchase_id.match(/^PO-(\d+)$/i)?.[1];
    if (reference) copy.purchase_id = Number(reference);
  }
  return copy;
}

export async function importSavedDemoData(data: Record<ModuleKey, Row[]>): Promise<void> {
  const datasets = Object.fromEntries(
    (Object.entries(resourcePath) as [ModuleKey, string][]).map(([key, path]) => [
      path,
      data[key].map((row) => migrationRow(key, row)),
    ]),
  );
  await request('inventory/import-demo/', 'POST', { datasets });
}

export async function saveInventoryRecord(
  key: ModuleKey,
  row: Row,
  originalId?: Row[string],
): Promise<Row> {
  const path = resourcePath[key];
  const normalizedRow = migrationRow(key, row);
  if (originalId === undefined) {
    const body = { ...normalizedRow };
    const idField = {
      Products: 'product_id',
      Categories: 'category_id',
      Suppliers: 'supplier_id',
      Customers: 'customer_id',
      Employees: 'Employee_ID',
      'Dairy Products': 'Product_ID',
      'Purchase Items': 'purchase_item_id',
      Sales: 'sale_id',
      'Sale Items': 'Sale_Item_ID',
      Payments: 'Payment_ID',
      Warehouses: 'WarehouseID',
      'Stock Transactions': 'TransactionID',
    }[key];
    if (autoIdFields.has(idField)) delete body[idField];
    return request(`inventory/${path}/`, 'POST', body);
  }
  return request(`inventory/${path}/${encodeURIComponent(String(originalId))}/`, 'PUT', normalizedRow);
}

export async function deleteInventoryRecord(key: ModuleKey, id: Row[string]): Promise<void> {
  await request(`inventory/${resourcePath[key]}/${encodeURIComponent(String(id))}/`, 'DELETE');
}

export function fetchDashboardSummary(): Promise<DashboardSummary> {
  return request('inventory/dashboard/');
}
