export interface UserFormState {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  phone: string;
  roleId: string;
  enrollPayroll: boolean;
  employeeCode: string;
  salary: number;
  bankProvider: string;
  bankAccountNumber: string;
  sendEmail: boolean;
}

export interface EditUserFormState {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  phone: string;
  roleId: string;
  salary: number;
  employeeCode: string;
  bankProvider: string;
  bankAccountNumber: string;
}
