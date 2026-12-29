import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  reservationsApi,
  ReservationStatus,
  getReservationGuestName,
  getReservationGuestPhone,
  type Reservation,
  type CreateReservationData,
} from '../api/reservations';
import { customersApi, type CreateCustomerData } from '../api/customers';
import { ordersApi, OrderType } from '../api/orders';
import { tablesApi, type Table } from '../api/tables';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import {
  CreateReservationModal,
  ReservationDetailsModal,
  getGraceTimerInfo,
  getDepositBadgeClass,
} from '../components/reservations/ReservationModals';
import {
  Plus,
  Search,
  Calendar,
  Users,
  Eye,
  Phone,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { getTimeAgo } from '../utils/dateFilters';

export default function ReservationsPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

  // Role-based capabilities
  const userRole = user?.role?.name || '';
  const isManager = ['Owner', 'Manager', 'Super Admin', 'Admin'].includes(userRole);
  const isCashier = userRole === 'Cashier';
  const isWaiter = userRole === 'Waiter';

  const canCreate = isManager || isCashier;
  const canConfirm = isManager || isCashier;
  const canSeat = isManager || isCashier || isWaiter;
  const canComplete = isManager || isCashier || isWaiter;
  const canMarkNoShow = isManager || isCashier;
  const canCancel = isManager || isCashier;
  const canDelete = isManager;

  const [formData, setFormData] = useState({
    customerFirstName: '',
    customerLastName: '',
    customerPhone: '',
    customerEmail: '',
    reservationDateTime: '',
    guests: '',
    tableIds: [] as string[], // Changed to array for multi-select
    notes: '',
    depositAmount: '',
    depositMethod: 'TELEBIRR',
    depositTxRef: '',
  });
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Fetch reservations
  const { data, isLoading } = useQuery({
    queryKey: ['reservations', user?.branch?.id],
    queryFn: () =>
      reservationsApi.getReservations({
        branchId: user?.branch?.id,
        limit: 100,
      }),
    enabled: !!user?.branch?.id,
  });

  const reservations = data?.data || [];

  // Open unpaid Dine-In orders for manual deposit application if not yet credited
  const { data: openOrdersData } = useQuery({
    queryKey: ['open-dinein-orders-for-deposit', user?.branch?.id],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        type: OrderType.DINE_IN,
        paymentStatus: 'UNPAID',
        limit: 30,
      }),
    enabled:
      !!user?.branch?.id &&
      isDetailsModalOpen &&
      selectedReservation?.depositStatus === 'PAID',
  });
  const openDineInOrders = openOrdersData?.data || [];

  // Fetch available tables
  const { data: tablesData } = useQuery({
    queryKey: ['tables', user?.branch?.id],
    queryFn: () => tablesApi.getAvailableTables(user?.branch?.id),
    enabled: !!user?.branch?.id,
  });

  const availableTables = Array.isArray(tablesData) ? tablesData : [];

  // Smart table suggestions based on guest count
  const suggestedTables = useMemo(() => {
    if (!formData.guests || !availableTables.length) return [];
    
    const guestCount = parseInt(formData.guests);
    if (isNaN(guestCount) || guestCount <= 0) return [];

    // Sort tables by capacity
    const sortedTables = [...availableTables].sort((a, b) => a.capacity - b.capacity);

    // Find best table combinations
    const suggestions: { tables: Table[]; totalCapacity: number; waste: number }[] = [];

    // Single table solutions
    sortedTables.forEach(table => {
      if (table.capacity >= guestCount) {
        suggestions.push({
          tables: [table],
          totalCapacity: table.capacity,
          waste: table.capacity - guestCount,
        });
      }
    });

    // Two table combinations
    for (let i = 0; i < sortedTables.length; i++) {
      for (let j = i + 1; j < sortedTables.length; j++) {
        const totalCapacity = sortedTables[i].capacity + sortedTables[j].capacity;
        if (totalCapacity >= guestCount) {
          suggestions.push({
            tables: [sortedTables[i], sortedTables[j]],
            totalCapacity,
            waste: totalCapacity - guestCount,
          });
        }
      }
    }

    // Sort by least waste, then by fewest tables
    suggestions.sort((a, b) => {
      if (a.waste !== b.waste) return a.waste - b.waste;
      return a.tables.length - b.tables.length;
    });

    return suggestions.slice(0, 5); // Return top 5 suggestions
  }, [formData.guests, availableTables]);

  // Calculate total capacity of selected tables
  const selectedTablesCapacity = useMemo(() => {
    return formData.tableIds.reduce((total, tableId) => {
      const table = availableTables.find(t => t.id === tableId);
      return total + (table?.capacity || 0);
    }, 0);
  }, [formData.tableIds, availableTables]);

  // Filter reservations
  const filteredReservations = reservations.filter((res: Reservation) => {
    const query = searchTerm.toLowerCase();
    return (
      getReservationGuestName(res).toLowerCase().includes(query) ||
      getReservationGuestPhone(res).toLowerCase().includes(query) ||
      res.confirmationCode?.toLowerCase().includes(query) ||
      res.table?.number?.toLowerCase().includes(query)
    );
  });

  // Create reservation mutation
  const createReservationMutation = useMutation({
    mutationFn: reservationsApi.createReservation,
    onSuccess: async () => {
      // Force refetch the reservations
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      toast.success('Reservation created successfully');
      setIsCreateModalOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create reservation');
    },
  });

  // Update reservation status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReservationStatus }) =>
      reservationsApi.updateReservationStatus(id, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      toast.success('Reservation status updated');
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update status');
    },
  });

  // Cancel reservation mutation
  const cancelReservationMutation = useMutation({
    mutationFn: (id: string) => reservationsApi.cancelReservation(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      toast.success('Reservation cancelled');
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to cancel reservation');
    },
  });

  // Delete reservation mutation
  const deleteReservationMutation = useMutation({
    mutationFn: (id: string) => reservationsApi.deleteReservation(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      toast.success('Reservation deleted');
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete reservation');
    },
  });

  // Verify or reject booking deposit mutation
  const verifyDepositMutation = useMutation({
    mutationFn: ({
      id,
      approved,
      tableIds,
      reason,
    }: {
      id: string;
      approved: boolean;
      tableIds?: string[];
      reason?: string;
    }) => reservationsApi.verifyDeposit(id, approved, tableIds, reason),
    onSuccess: async (updated, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['tables'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      if (variables.approved) {
        setSelectedReservation(updated);
        toast.success('Deposit verified & table booking confirmed!');
      } else {
        setIsDetailsModalOpen(false);
        toast.success('Deposit rejected & reservation cancelled');
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to verify reservation deposit');
    },
  });

  // Apply PAID reservation deposit onto an open Dine-In order
  const applyDepositMutation = useMutation({
    mutationFn: ({ reservationId, orderId }: { reservationId: string; orderId: string }) =>
      reservationsApi.applyDepositToOrder(reservationId, orderId),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['open-dinein-orders-for-deposit'] });
      await queryClient.refetchQueries({ queryKey: ['reservations', user?.branch?.id] });
      toast.success(`Credited ${Number(res.creditAmount || 0).toFixed(2)} ETB deposit to order!`);
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to apply deposit to order');
    },
  });

  const handleCreateReservation = async () => {
    if (!canCreate) {
      toast.error('Only Managers and Front Desk/Cashiers can create reservations');
      return;
    }

    // Validate required fields only (table is optional)
    if (
      !formData.customerFirstName.trim() ||
      !formData.customerLastName.trim() ||
      !formData.customerPhone.trim() ||
      !formData.reservationDateTime ||
      !formData.guests
    ) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const normalizedPhone = formData.customerPhone.trim();
      const normalizedEmail = formData.customerEmail.trim().toLowerCase();
      const enteredGuestName = `${formData.customerFirstName.trim()} ${formData.customerLastName.trim()}`.trim();

      // Step 1: Check if customer already exists by phone or email (without overwriting their profile)
      let customer;
      try {
        const existingCustomers = await customersApi.getCustomers(user?.restaurant?.id);
        customer = existingCustomers.data.find(
          (c) =>
            c.restaurantId === user?.restaurant?.id &&
            (c.phone === normalizedPhone ||
              (normalizedEmail && c.email?.toLowerCase() === normalizedEmail))
        );
      } catch (error) {
        console.log('Error searching for customer:', error);
      }

      // Step 2: Create customer if not found
      if (!customer) {
        const customerData: CreateCustomerData = {
          firstName: formData.customerFirstName.trim(),
          lastName: formData.customerLastName.trim(),
          phone: normalizedPhone,
          email: formData.customerEmail.trim() || undefined,
          restaurantId: user?.restaurant?.id || '',
        };

        customer = await customersApi.createCustomer(customerData);
      }

      // Step 3: Create reservation with customer ID + exact booking contact snapshot
      const numericDeposit = parseFloat(formData.depositAmount || '0');
      const reservationData: CreateReservationData = {
        customerId: customer.id,
        guestName: enteredGuestName,
        guestPhone: normalizedPhone,
        guestEmail: formData.customerEmail.trim() || undefined,
        branchId: user?.branch?.id || '',
        tableIds: formData.tableIds.length > 0 ? formData.tableIds : undefined,
        reservationDate: formData.reservationDateTime,
        guests: parseInt(formData.guests),
        notes: formData.notes,
        ...(numericDeposit > 0
          ? {
              depositAmount: numericDeposit,
              depositStatus: 'PAID',
              depositMethod: formData.depositMethod || 'TELEBIRR',
              depositTxRef: formData.depositTxRef.trim() || undefined,
            }
          : {}),
      };

      createReservationMutation.mutate(reservationData);
    } catch (error: any) {
      console.error('Error creating reservation:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to create reservation';
      toast.error(errorMessage);
    }
  };

  const handleViewDetails = (reservation: Reservation) => {
    setSelectedReservation(reservation);
    setIsDetailsModalOpen(true);
  };

  const handleUpdateStatus = (status: ReservationStatus) => {
    if (selectedReservation) {
      updateStatusMutation.mutate({ id: selectedReservation.id, status });
    }
  };

  const handleCancelReservation = () => {
    if (!canCancel) {
      toast.error('You do not have permission to cancel reservations');
      return;
    }
    if (selectedReservation && window.confirm('Are you sure you want to cancel this reservation?')) {
      cancelReservationMutation.mutate(selectedReservation.id);
    }
  };

  const handleDeleteReservation = () => {
    if (!canDelete) {
      toast.error('Only Managers and Owners can delete reservations');
      return;
    }
    if (selectedReservation && window.confirm('Are you sure you want to permanently delete this reservation? This action cannot be undone.')) {
      deleteReservationMutation.mutate(selectedReservation.id);
    }
  };

  const resetForm = () => {
    setFormData({
      customerFirstName: '',
      customerLastName: '',
      customerPhone: '',
      customerEmail: '',
      reservationDateTime: '',
      guests: '',
      tableIds: [],
      notes: '',
      depositAmount: '',
      depositMethod: 'TELEBIRR',
      depositTxRef: '',
    });
  };

  const getStatusColor = (status: ReservationStatus) => {
    switch (status) {
      case ReservationStatus.PENDING:
        return 'bg-yellow-100 text-yellow-700';
      case ReservationStatus.CONFIRMED:
        return 'bg-blue-100 text-blue-700';
      case ReservationStatus.SEATED:
        return 'bg-purple-100 text-purple-700';
      case ReservationStatus.COMPLETED:
        return 'bg-green-100 text-green-700';
      case ReservationStatus.CANCELLED:
        return 'bg-red-100 text-red-700';
      case ReservationStatus.NO_SHOW:
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  // Statistics
  const stats = {
    total: reservations.length,
    today: reservations.filter((r: Reservation) => {
      const today = new Date().toDateString();
      return new Date(r.reservationDate).toDateString() === today;
    }).length,
    upcoming: reservations.filter(
      (r: Reservation) =>
        r.status === ReservationStatus.PENDING || r.status === ReservationStatus.CONFIRMED
    ).length,
    completed: reservations.filter((r: Reservation) => r.status === ReservationStatus.COMPLETED)
      .length,
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-200 rounded" />
            ))}
          </div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-200 rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reservations</h1>
            {isManager && (
              <Badge className="bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/40 font-medium">
                Manager Control
              </Badge>
            )}
            {isCashier && (
              <Badge className="bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/40 font-medium">
                Front Desk & Reception
              </Badge>
            )}
            {isWaiter && (
              <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-[#eab308] border-amber-200 dark:border-amber-800/40 font-medium">
                Floor Service & Seating
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isWaiter
              ? 'View expected guest arrivals and seat arriving parties at their reserved tables'
              : 'Manage table bookings, phone reservations, and guest arrivals'}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setIsCreateModalOpen(true)} className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer">
            <Plus className="w-4 h-4 mr-2" />
            New Reservation
          </Button>
        )}
      </div>

      {/* Statistics Cards - 2x2 grid on mobile, 4 columns on desktop */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="p-4 bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b]">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{stats.total}</p>
          </div>
        </Card>

        <Card className="p-4 bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b]">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Today</p>
            <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{stats.today}</p>
          </div>
        </Card>

        <Card className="p-4 bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b]">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Upcoming</p>
            <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mt-1">{stats.upcoming}</p>
          </div>
        </Card>

        <Card className="p-4 bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b]">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Completed</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats.completed}</p>
          </div>
        </Card>
      </div>

      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="Search by customer name, phone, or table..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-[#060504] border-gray-200 dark:border-[#332a1b] dark:text-white dark:placeholder-gray-500"
          />
        </div>
      </div>

      {/* Reservations Table - Wrapped in horizontal scroll container */}
      <div className="bg-white dark:bg-[#060504] rounded-lg border border-gray-200 dark:border-[#332a1b] overflow-hidden">
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full align-middle">
            {/* Table Header */}
            <div className="grid grid-cols-[50px_145px_125px_145px_75px_120px_190px_100px_44px] gap-3 px-4 py-3 bg-gray-50 dark:bg-[#100d09] border-b border-gray-200 dark:border-[#332a1b] text-sm font-medium text-gray-600 dark:text-gray-400">
              <div>#</div>
              <div>Customer</div>
              <div>Phone</div>
              <div>Date & Time</div>
              <div>Guests</div>
              <div>Table</div>
              <div>Status &amp; Grace</div>
              <div>Created</div>
              <div></div>
            </div>

            {/* Table Body */}
            <div className="divide-y divide-gray-200 dark:divide-[#332a1b]">
              {filteredReservations.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-[#1c1812] flex items-center justify-center mx-auto mb-4">
                    <Calendar className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No reservations found</h3>
                  <p className="text-gray-500 dark:text-gray-400 mb-4">
                    {searchTerm
                      ? 'Try adjusting your search'
                      : canCreate
                      ? 'Create your first reservation'
                      : 'No upcoming reservations scheduled.'}
                  </p>
                  {!searchTerm && canCreate && (
                    <Button onClick={() => setIsCreateModalOpen(true)} className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer">
                      <Plus className="w-4 h-4 mr-2" />
                      New Reservation
                    </Button>
                  )}
                </div>
              ) : (
                filteredReservations.map((reservation: Reservation, index: number) => {
                  const graceInfo = getGraceTimerInfo(reservation, nowMs);
                  const hasDeposit =
                    Number(reservation.depositAmount || 0) > 0 ||
                    (reservation.depositStatus && reservation.depositStatus !== 'NONE');

                  return (
                    <div
                      key={reservation.id}
                      onClick={() => handleViewDetails(reservation)}
                      className="grid grid-cols-[50px_145px_125px_145px_75px_120px_190px_100px_44px] gap-3 px-4 py-4 hover:bg-gray-50 dark:hover:bg-[#262016]/30 transition-colors items-center text-sm cursor-pointer"
                    >
                      {/* Number */}
                      <div className="font-medium text-gray-900 dark:text-white">{index + 1}</div>

                      {/* Customer */}
                      <div className="text-gray-900 dark:text-white font-medium truncate">
                        {getReservationGuestName(reservation)}
                      </div>

                      {/* Phone */}
                      <div>
                        {getReservationGuestPhone(reservation) ? (
                          <a
                            href={`tel:${getReservationGuestPhone(reservation)}`}
                            onClick={(e) => e.stopPropagation()}
                            title="Call customer"
                            className="inline-flex items-center gap-1 text-amber-700 dark:text-[#eab308] hover:underline font-medium"
                          >
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span>{getReservationGuestPhone(reservation)}</span>
                          </a>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </div>

                      {/* Date & Time */}
                      <div className="text-gray-700 dark:text-gray-300">
                        {format(new Date(reservation.reservationDate), 'MMM dd, yyyy HH:mm')}
                      </div>

                      {/* Guests */}
                      <div className="text-gray-700 dark:text-gray-300 flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {reservation.guests}
                      </div>

                      {/* Table */}
                      <div className="text-gray-700 dark:text-gray-300 truncate">
                        {reservation.reservationTables && reservation.reservationTables.length > 0
                          ? reservation.reservationTables
                              .map((rt) => `Table ${rt.table.number}`)
                              .join(', ')
                          : reservation.table
                          ? `Table ${reservation.table.number}`
                          : 'Not assigned'}
                      </div>

                      {/* Status, Deposit & 15-Min Grace Timer */}
                      <div className="flex flex-col gap-1 items-start">
                        <div className="flex items-center gap-1 flex-wrap">
                          <Badge className={`${getStatusColor(reservation.status)} font-normal text-xs`}>
                            {reservation.status}
                          </Badge>
                          {(reservation.confirmationCode || reservation.source === 'ONLINE') && (
                            <span className="text-[10px] font-mono text-amber-700 dark:text-[#eab308]">
                              {reservation.confirmationCode || 'ONLINE'}
                            </span>
                          )}
                        </div>
                        {hasDeposit && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${getDepositBadgeClass(
                              reservation.depositStatus
                            )}`}
                          >
                            {Number(reservation.depositAmount || 0).toFixed(0)} ETB •{' '}
                            {String(reservation.depositStatus || '').replace('_', ' ')}
                          </span>
                        )}
                        {graceInfo && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${graceInfo.badgeClass}`}
                          >
                            {graceInfo.label}
                          </span>
                        )}
                      </div>

                      {/* Created */}
                      <div className="text-gray-500 text-xs">{getTimeAgo(reservation.createdAt)}</div>

                      {/* Actions */}
                      <div className="flex justify-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleViewDetails(reservation);
                          }}
                          className="p-1 hover:bg-gray-100 dark:hover:bg-[#262016] rounded transition-colors"
                        >
                          <Eye className="w-5 h-5 text-gray-400" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <CreateReservationModal
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        formData={formData}
        setFormData={setFormData}
        availableTables={availableTables}
        suggestedTables={suggestedTables}
        selectedTablesCapacity={selectedTablesCapacity}
        isPending={createReservationMutation.isPending}
        onSubmit={handleCreateReservation}
      />

      <ReservationDetailsModal
        open={isDetailsModalOpen}
        onOpenChange={setIsDetailsModalOpen}
        reservation={selectedReservation}
        availableTables={availableTables}
        openDineInOrders={openDineInOrders}
        nowMs={nowMs}
        getStatusColor={getStatusColor}
        canConfirm={canConfirm}
        canSeat={canSeat}
        canComplete={canComplete}
        canMarkNoShow={canMarkNoShow}
        canCancel={canCancel}
        canDelete={canDelete}
        isVerifyingDeposit={verifyDepositMutation.isPending}
        isApplyingDeposit={applyDepositMutation.isPending}
        onVerifyDeposit={(id, approved, tableIds, reason) =>
          verifyDepositMutation.mutate({ id, approved, tableIds, reason })
        }
        onApplyDepositToOrder={(reservationId, orderId) =>
          applyDepositMutation.mutate({ reservationId, orderId })
        }
        onUpdateStatus={handleUpdateStatus}
        onCancelReservation={handleCancelReservation}
        onDeleteReservation={handleDeleteReservation}
      />
    </div>
  );
}
