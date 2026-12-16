export type AccountStatus = 'CREATED' | 'SUSPENDED' | 'ACTIVATED';

export type OperationType = 'CREDIT' | 'DEBIT';

export interface CustomerDTO {
  id?: number;
  name: string;
  email: string;
}

export interface BankAccountDTO {
  id?: string;
  balance?: number;
  createdAt?: string;
  status?: AccountStatus;
  currency?: string;
  customer?: CustomerDTO;
}

export interface BankAccountCreateDTO {
  type: "CURRENT" | "SAVING"; // "CURRENT" ou "SAVING"
  customerId: string;
  balance?: number;
  currency?: string;
  overDraft?: number;    // utile si type = CURRENT
  interestRate?: number; // utile si type = SAVING
}

export interface AccountOperationDTO {
  id?: number;
  operationDate?: string;
  amount?: number;
  operationType?: OperationType;
  description?: string;
}

export interface AccountHistoryDTO {
  accountId: string;
  balance: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  accountOperationDTOList: AccountOperationDTO[];
}

export interface PageableParams {
  page?: number;
  size?: number;
  sort?: string[];
}

export interface SortObject {
  empty: boolean;
  sorted: boolean;
  unsorted: boolean;
}

export interface PageableObject {
  offset: number;
  sort: SortObject;
  pageNumber: number;
  paged: boolean;
  unpaged: boolean;
  pageSize: number;
}

export interface PageResponse<T> {
  totalPages: number;
  totalElements: number;
  size: number;
  content: T[];
  number: number;
  sort: SortObject;
  numberOfElements: number;
  pageable: PageableObject;
  first: boolean;
  last: boolean;
  empty: boolean;
}
