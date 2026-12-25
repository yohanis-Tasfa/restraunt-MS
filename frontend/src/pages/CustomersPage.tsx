import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Plus,
  Search,
  Edit,
  Trash2,
  Award,
  Phone,
  Mail,
  MapPin,
  History,
  X,
  Calendar,
  Tag,
} from 'lucide-react';
import PromoCodesSection from '../components/customers/PromoCodesSection';
import {
  customersApi,
  type Customer,
  type CreateCustomerData,
  type CustomerStats,
} from '../api/customers';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 'demo-cust-1',
    firstName: 'Abel',
    lastName: 'Tesfaye',
    email: 'abel.tesfaye@example.et',
    phone: '+251 911 550 112',
    city: 'Addis Ababa',
    address: 'Bole Medhanialem',
    restaurantId: 'demo-rest',
    loyaltyPoints: 480,
    totalOrders: 16,
    totalSpent: 12450,
    segment: 'vip',
    notes: 'Prefers extra berbere sauce on special kitfo.',
    createdAt: new Date(Date.now() - 90 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { orders: 16, reservations: 3 },
  },
  {
    id: 'demo-cust-2',
    firstName: 'Hanna',
    lastName: 'Girma',
    email: 'hanna.g@example.et',
    phone: '+251 923 778 210',
    city: 'Addis Ababa',
    address: 'Kazanchis',
    restaurantId: 'demo-rest',
    loyaltyPoints: 165,
    totalOrders: 5,
    totalSpent: 3280,
    segment: 'regular',
    createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { orders: 5, reservations: 1 },
  },
  {
    id: 'demo-cust-3',
    firstName: 'Mikiyas',
    lastName: 'Desta',
    phone: '+251 934 119 884',
    city: 'Addis Ababa',
    restaurantId: 'demo-rest',
    loyaltyPoints: 40,
    totalOrders: 1,
    totalSpent: 680,
    segment: 'new',
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { orders: 1, reservations: 0 },
  },
];

const DEMO_STATS: CustomerStats = {
  totalCustomers: 3,
  activeCustomers: 3,
  totalLoyaltyPoints: 685,
  averageOrderValue: 5470,
  segments: { vip: 1, regular: 1, new: 1 },
};

export default function CustomersPage() {
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();
  const queryClient = useQueryClient();
  const restaurantId = user?.restaurant?.id;

  const [searchQuery, setSearchQuery] = useState('');
  const [pageTab, setPageTab] = useState<'customers' | 'promos'>('customers');
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'vip' | 'regular' | 'new'>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [loyaltyCustomer, setLoyaltyCustomer] = useState<Customer | null>(null);
  const [pointsDelta, setPointsDelta] = useState('50');
  const [pointsReason, setPointsReason] = useState('');

  const [formState, setFormState] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    birthday: '',
    notes: '',
  });

  const { data: liveResp, isLoading } = useQuery({
    queryKey: ['customers', restaurantId],
    queryFn: () => customersApi.getCustomers({ restaurantId, limit: 200 }),
    enabled: !isDemoMode,
  });

  const { data: liveStats } = useQuery({
    queryKey: ['customer-stats', restaurantId],
    queryFn: () => customersApi.getStats(restaurantId),
    enabled: !isDemoMode,
  });

  const { data: customerOrdersResp, isLoading: loadingOrders } = useQuery({
    queryKey: ['customer-orders', historyCustomer?.id],
    queryFn: () => customersApi.getCustomerOrders(historyCustomer!.id),
    enabled: !!historyCustomer && !isDemoMode,
  });

  const { data: customerReservationsResp } = useQuery({
    queryKey: ['customer-reservations', historyCustomer?.id],
    queryFn: () => customersApi.getCustomerReservations(historyCustomer!.id),
    enabled: !!historyCustomer && !isDemoMode,
  });

  const customers: Customer[] = isDemoMode ? DEMO_CUSTOMERS : liveResp?.data || [];
  const stats: CustomerStats = isDemoMode
    ? DEMO_STATS
    : liveStats || {
        totalCustomers: customers.length,
        activeCustomers: customers.filter((c) => c.totalOrders > 0).length,
        totalLoyaltyPoints: customers.reduce((s, c) => s + (c.loyaltyPoints || 0), 0),
        averageOrderValue: 0,
        segments: {
          vip: customers.filter((c) => c.segment === 'vip').length,
          regular: customers.filter((c) => c.segment === 'regular').length,
          new: customers.filter((c) => !c.segment || c.segment === 'new').length,
        },
      };

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const q = searchQuery.trim().toLowerCase();
      const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
      const matchesSearch =
        !q ||
        fullName.includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.city?.toLowerCase().includes(q);
      const seg = c.segment || 'new';
      const matchesSeg = segmentFilter === 'all' || seg === segmentFilter;
      return matchesSearch && matchesSeg;
    });
  }, [customers, searchQuery, segmentFilter]);

  const createMutation = useMutation({
    mutationFn: (data: CreateCustomerData) => customersApi.createCustomer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-stats'] });
      toast.success('Customer added');
      closeForm();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to add customer');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateCustomerData> }) =>
      customersApi.updateCustomer(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-stats'] });
      toast.success('Customer updated');
      closeForm();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update customer');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => customersApi.deleteCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-stats'] });
      toast.success('Customer deleted');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete customer');
    },
  });

  const loyaltyMutation = useMutation({
    mutationFn: ({ id, points, reason }: { id: string; points: number; reason: string }) =>
      customersApi.manageLoyaltyPoints(id, points, reason),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-stats'] });
      toast.success(`Points updated! New balance: ${res.currentPoints} pts`);
      setLoyaltyCustomer(null);
      setPointsDelta('50');
      setPointsReason('');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update loyalty points');
    },
  });

  const openCreateForm = () => {
    setEditingCustomer(null);
    setFormState({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      city: '',
      address: '',
      birthday: '',
      notes: '',
    });
    setIsFormOpen(true);
  };

  const openEditForm = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormState({
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone || '',
      email: customer.email || '',
      city: customer.city || '',
      address: customer.address || '',
      birthday: customer.birthday ? customer.birthday.slice(0, 10) : '',
      notes: customer.notes || '',
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingCustomer(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      toast.error('Switch to Live Mode to modify customer records');
      return;
    }
    if (!formState.firstName.trim() || !formState.lastName.trim()) {
      toast.error('First and last name are required');
      return;
    }

    const payload: Partial<CreateCustomerData> = {
      firstName: formState.firstName.trim(),
      lastName: formState.lastName.trim(),
      phone: formState.phone.trim() || undefined,
      email: formState.email.trim() || undefined,
      city: formState.city.trim() || undefined,
      address: formState.address.trim() || undefined,
      birthday: formState.birthday || undefined,
      notes: formState.notes.trim() || undefined,
    };

    if (editingCustomer) {
      updateMutation.mutate({ id: editingCustomer.id, data: payload });
    } else {
      if (!restaurantId) {
        toast.error('Restaurant context unavailable');
        return;
      }
      createMutation.mutate({ ...(payload as CreateCustomerData), restaurantId });
    }
  };

  const handleLoyaltySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      toast.error('Switch to Live Mode to adjust loyalty points');
      return;
    }
    if (!loyaltyCustomer) return;
    const pts = parseInt(pointsDelta, 10);
    if (Number.isNaN(pts) || pts === 0) {
      toast.error('Enter a non-zero integer point adjustment (e.g., 50 or -50)');
      return;
    }
    if (!pointsReason.trim()) {
      toast.error('Please enter a reason');
      return;
    }
    loyaltyMutation.mutate({ id: loyaltyCustomer.id, points: pts, reason: pointsReason.trim() });
  };

  const getSegmentBadge = (segment?: string) => {
    if (segment === 'vip') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    }
    if (segment === 'regular') {
      return 'bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676]';
    }
    return 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300';
  };

  return (
    <div className="p-4 sm:p-6 bg-gray-50 dark:bg-[#07130e] text-gray-900 dark:text-gray-100 min-h-screen space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-600 dark:text-[#00e676]" />
            Customers, Loyalty &amp; Promos
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Track guest profiles, loyalty point balances, and discount promo codes.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl border border-gray-200 dark:border-[#143225] bg-white dark:bg-[#091a13] p-1">
            <button
              type="button"
              onClick={() => setPageTab('customers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                pageTab === 'customers'
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              <Users className="w-3.5 h-3.5 inline mr-1" />
              Customers
            </button>
            <button
              type="button"
              onClick={() => setPageTab('promos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                pageTab === 'promos'
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              <Tag className="w-3.5 h-3.5 inline mr-1" />
              Promo Codes
            </button>
          </div>

          {pageTab === 'customers' && (
            <Button
              onClick={openCreateForm}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </Button>
          )}
        </div>
      </div>

      {pageTab === 'promos' ? (
        <PromoCodesSection restaurantId={restaurantId} />
      ) : (
        <>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Customers</div>
          <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">
            {stats.totalCustomers}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {stats.activeCustomers} with orders
          </div>
        </div>
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">VIP Guests</div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {stats.segments.vip}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {stats.segments.regular} regular • {stats.segments.new} new
          </div>
        </div>
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Outstanding Loyalty Points</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-[#00e676] mt-1">
            {stats.totalLoyaltyPoints.toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Avg. Customer Spend</div>
          <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
            Br {Number(stats.averageOrderValue || 0).toFixed(0)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, email..."
            className="pl-9 dark:bg-[#071a12] dark:border-[#143225]"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(['all', 'vip', 'regular', 'new'] as const).map((seg) => (
            <button
              key={seg}
              onClick={() => setSegmentFilter(seg)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                segmentFilter === seg
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 dark:bg-[#0c2219] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#123627]'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Cards Grid */}
      {isLoading && !isDemoMode ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-12 text-center text-gray-500">
          Loading customers...
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-12 text-center text-gray-500">
          No customers matched your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map((customer) => (
            <div
              key={customer.id}
              className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white">
                      {customer.firstName} {customer.lastName}
                    </h3>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {customer.totalOrders} order{customer.totalOrders === 1 ? '' : 's'} • Br{' '}
                      {Number(customer.totalSpent || 0).toFixed(2)} spent
                    </span>
                  </div>
                  <Badge className={`uppercase text-[10px] ${getSegmentBadge(customer.segment)}`}>
                    {customer.segment || 'new'}
                  </Badge>
                </div>

                <div className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
                  {customer.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <span>{customer.phone}</span>
                    </div>
                  )}
                  {customer.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      <span className="truncate">{customer.email}</span>
                    </div>
                  )}
                  {(customer.address || customer.city) && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      <span>{[customer.address, customer.city].filter(Boolean).join(', ')}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225]">
                  <span className="text-xs font-medium text-emerald-800 dark:text-gray-300 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600 dark:text-[#00e676]" />
                    Loyalty Balance
                  </span>
                  <span className="font-bold text-sm text-emerald-700 dark:text-[#00e676]">
                    {customer.loyaltyPoints} pts
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-[#143225] flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setHistoryCustomer(customer)}
                    className="text-xs h-8 px-2.5 dark:border-[#143225]"
                  >
                    <History className="w-3.5 h-3.5 mr-1" />
                    History
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setLoyaltyCustomer(customer);
                      setPointsDelta('50');
                      setPointsReason('');
                    }}
                    className="text-xs h-8 px-2.5 border-emerald-300 dark:border-[#1a4a35] text-emerald-700 dark:text-[#00e676]"
                  >
                    <Award className="w-3.5 h-3.5 mr-1" />
                    Points
                  </Button>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEditForm(customer)}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-[#143225] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#12281d] cursor-pointer"
                    title="Edit"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (isDemoMode) {
                        toast.error('Switch to Live Mode to delete customers');
                        return;
                      }
                      if (confirm(`Delete customer ${customer.firstName} ${customer.lastName}?`)) {
                        deleteMutation.mutate(customer.id);
                      }
                    }}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-[#143225]">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingCustomer ? 'Edit Customer' : 'Add Customer'}
              </h2>
              <button onClick={closeForm} className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    First Name *
                  </label>
                  <Input
                    value={formState.firstName}
                    onChange={(e) => setFormState({ ...formState, firstName: e.target.value })}
                    required
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Last Name *
                  </label>
                  <Input
                    value={formState.lastName}
                    onChange={(e) => setFormState({ ...formState, lastName: e.target.value })}
                    required
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Phone
                  </label>
                  <Input
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Email
                  </label>
                  <Input
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    City
                  </label>
                  <Input
                    value={formState.city}
                    onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Birthday
                  </label>
                  <Input
                    type="date"
                    value={formState.birthday}
                    onChange={(e) => setFormState({ ...formState, birthday: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Address
                </label>
                <Input
                  value={formState.address}
                  onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Guest Notes / Preferences
                </label>
                <textarea
                  rows={2}
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white rounded-lg"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeForm} className="flex-1">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {editingCustomer ? 'Save Changes' : 'Create Customer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loyalty Points Adjustment Modal */}
      {loyaltyCustomer && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-[#143225]">
              <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
                Adjust Loyalty Points
              </h2>
              <button
                onClick={() => setLoyaltyCustomer(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLoyaltySubmit} className="p-5 space-y-4">
              <div className="text-sm text-gray-600 dark:text-gray-300">
                Guest:{' '}
                <strong className="text-gray-900 dark:text-white">
                  {loyaltyCustomer.firstName} {loyaltyCustomer.lastName}
                </strong>{' '}
                (Current balance: <strong>{loyaltyCustomer.loyaltyPoints} pts</strong>)
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Points Change (positive to award, negative to redeem)
                </label>
                <Input
                  type="number"
                  value={pointsDelta}
                  onChange={(e) => setPointsDelta(e.target.value)}
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Reason *
                </label>
                <Input
                  value={pointsReason}
                  onChange={(e) => setPointsReason(e.target.value)}
                  placeholder="e.g., VIP bonus, birthday gift, redeemed meal discount"
                  required
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLoyaltyCustomer(null)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loyaltyMutation.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {loyaltyMutation.isPending ? 'Updating...' : 'Apply Adjustment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-[#143225]">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {historyCustomer.firstName} {historyCustomer.lastName}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Order history & reservations
                </p>
              </div>
              <button
                onClick={() => setHistoryCustomer(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                  Recent Orders
                </h3>
                {isDemoMode ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Demo preview: {historyCustomer.totalOrders} orders totaling Br{' '}
                    {historyCustomer.totalSpent.toFixed(2)}.
                  </p>
                ) : loadingOrders ? (
                  <p className="text-xs text-gray-500">Loading order history...</p>
                ) : (customerOrdersResp?.data?.length || 0) === 0 ? (
                  <p className="text-xs text-gray-500">No orders recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {customerOrdersResp?.data?.map((o: any) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] text-xs"
                      >
                        <div>
                          <span className="font-bold text-gray-900 dark:text-white">
                            #{o.orderNumber}
                          </span>{' '}
                          <span className="text-gray-500">• {o.type}</span>
                          <div className="text-gray-400 mt-0.5">
                            {o.createdAt ? format(new Date(o.createdAt), 'MMM d, yyyy h:mm a') : ''}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-emerald-600 dark:text-[#00e676]">
                            Br {Number(o.total || 0).toFixed(2)}
                          </div>
                          <div className="text-[10px] uppercase text-gray-500">{o.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!isDemoMode && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Reservations ({customerReservationsResp?.data?.length || 0})
                  </h3>
                  {(customerReservationsResp?.data?.length || 0) === 0 ? (
                    <p className="text-xs text-gray-500">No reservations found.</p>
                  ) : (
                    <div className="space-y-2">
                      {customerReservationsResp?.data?.map((r: any) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] text-xs"
                        >
                          <div>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              Party of {r.partySize}
                            </span>
                            <div className="text-gray-400">
                              {r.reservationDate
                                ? format(new Date(r.reservationDate), 'MMM d, yyyy')
                                : ''}{' '}
                              {r.reservationTime || ''}
                            </div>
                          </div>
                          <Badge variant="outline">{r.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {historyCustomer.notes && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Notes & Audit Log
                  </h3>
                  <pre className="whitespace-pre-wrap text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-[#071a12] p-3 rounded-lg border border-gray-200 dark:border-[#143225] font-sans">
                    {historyCustomer.notes}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
