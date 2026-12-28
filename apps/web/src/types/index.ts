export type Role = 'CASHIER' | 'MANAGER' | 'OWNER';

export type User = {
  id: number;
  name: string;
  username: string;
  role: Role | string;
};
