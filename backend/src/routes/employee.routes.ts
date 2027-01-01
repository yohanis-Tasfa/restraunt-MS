import { Router } from 'express';
import { employeeController } from '../controllers/employee.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Employee routes
router.post('/', authorize('employees.update', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.createEmployee);
router.get('/', authorize('employees.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.getAllEmployees);
router.get('/stats', authorize('employees.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.getEmployeeStats);
router.get('/:id', authorize('employees.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.getEmployeeById);
router.put('/:id', authorize('employees.update', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.updateEmployee);
router.delete('/:id', authorize('employees.delete', 'Owner', 'Super Admin'), employeeController.deleteEmployee);

// Payroll routes
router.post('/payroll', authorize('employees.update', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.createPayroll);
router.get('/payroll/list', authorize('employees.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.getPayrolls);
router.put('/payroll/:id/status', authorize('employees.update', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.updatePayrollStatus);

// Attendance routes
router.get('/attendance/list', authorize('attendance.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.getAttendance);
router.post('/attendance', authorize('attendance.create', 'Manager', 'Owner', 'Admin', 'Super Admin'), employeeController.markAttendance);

export default router;
