export interface ViewingProof {
  image: string;
  empName: string;
  amount: number;
  ref: string;
  channel: string;
}

export interface ProcessPayrollFormState {
  employeeId: string;
  period: string;
  basicSalary: number;
  allowances: number;
  overtime: number;
  deductions: number;
  notes: string;
}
