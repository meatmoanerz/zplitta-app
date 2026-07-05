export interface Member {
  id: string;
  name: string;
  is_active: boolean;
}

export interface ExpenseShare {
  member_id: string;
  share_amount: number;
}

export interface Expense {
  id: string;
  paid_by: string;
  description: string;
  amount: number;
  date: string;
  shares: ExpenseShare[];
}

export interface Settlement {
  id: string;
  from_member: string;
  to_member: string;
  amount: number;
  date: string;
}

export interface Transfer {
  from_member: string;
  to_member: string;
  amount: number;
}

export interface GroupData {
  group: { id: string; name: string; currency: string; invite_code: string };
  me: { id: string; name: string };
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  balances: Record<string, number>;
  suggested: Transfer[];
}

/** Medlemskap sparade i localStorage på klienten. */
export interface Membership {
  groupId: string;
  groupName: string;
  memberToken: string;
  memberName: string;
}
