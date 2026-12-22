export const ROLES = ['owner', 'manager', 'salesperson', 'staff'] as const;
export type Role = (typeof ROLES)[number];

/** Who is calling: the employee behind the verified access token, with their role as it is now. */
export interface Ctx {
  employeeId: string;
  role: Role;
}

/** The owner and the manager see everyone's records; a salesperson or staff member sees only their own. */
export const seesEveryone = (ctx: Ctx): boolean => ctx.role === 'owner' || ctx.role === 'manager';
