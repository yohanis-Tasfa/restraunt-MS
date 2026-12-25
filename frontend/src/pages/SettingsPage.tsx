import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings as SettingsIcon,
  Save,
  RotateCcw,
  Sparkles,
  Store,
  Receipt,
  Award,
  Package,
} from 'lucide-react';
import settingsApi from '../api/settings';
import { paymentsApi } from '../api/payments';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import toast from 'react-hot-toast';

type SettingsTab = 'restaurant' | 'orders' | 'loyalty' | 'inventory';

export default function SettingsPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>('restaurant');

  const restaurantId = user?.restaurant?.id;

  const { data: restaurantData, isLoading: loadingRestaurant } = useQuery({
    queryKey: ['restaurant-settings-profile', restaurantId],
    queryFn: async () => {
      if (restaurantId) {
        return settingsApi.getRestaurant(restaurantId);
      }
      const list = await settingsApi.getRestaurants();
      return list[0];
    },
  });

  const { data: allSettings = [], isLoading: loadingSettings } = useQuery({
    queryKey: ['system-settings'],
    queryFn: () => settingsApi.getAll(),
  });

  const { data: gatewayStatus } = useQuery({
    queryKey: ['gateway-status'],
    queryFn: () => paymentsApi.getGatewayStatus(),
    enabled: activeTab === 'loyalty',
  });

  const { data: webhookLogs = [] } = useQuery({
    queryKey: ['webhook-logs'],
    queryFn: () => paymentsApi.getWebhookLogs(15),
    enabled: activeTab === 'loyalty',
  });

  // Restaurant + Tax State (backed directly by Restaurant table + mirrored in Setting keys)
  const [restForm, setRestForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    currency: 'ETB',
    taxRate: '0',
    vatRate: '15',
    serviceCharge: '10',
  });

  // Operational Setting Keys State
  const [kvForm, setKvForm] = useState<Record<string, any>>({
    'tax.serviceChargeEnabled': true,
    'order.prefix': 'ORD',
    'order.startNumber': 1000,
    'order.timeout': 30,
    'order.autoPrintReceipt': false,
    'order.autoPrintKitchen': true,
    'receipt.header': 'Thank you for dining with us!',
    'receipt.footer': 'Please visit us again!',
    'receipt.showTax': true,
    'loyalty.enabled': true,
    'loyalty.pointsRatio': 10,
    'loyalty.redemptionRatio': 0.5,
    'loyalty.minOrder': 100,
    'payment.telebirr.enabled': true,
    'payment.cbeBirr.enabled': true,
    'payment.gatewayTestMode': true,
    'inventory.lowStockThreshold': 10,
    'inventory.autoDeduct': true,
    'inventory.expiryAlertDays': 7,
    'notifications.lowStock': true,
    'notifications.reservation': true,
    'notifications.email.enabled': false,
    'notifications.sms.enabled': false,
  });

  useEffect(() => {
    if (restaurantData) {
      setRestForm({
        name: restaurantData.name || '',
        email: restaurantData.email || '',
        phone: restaurantData.phone || '',
        address: restaurantData.address || '',
        city: restaurantData.city || '',
        currency: restaurantData.currency || 'ETB',
        taxRate: String(restaurantData.taxRate ?? 0),
        vatRate: String(restaurantData.vatRate ?? 15),
        serviceCharge: String(restaurantData.serviceCharge ?? 10),
      });
    }
  }, [restaurantData]);

  useEffect(() => {
    if (allSettings.length > 0) {
      setKvForm((prev) => {
        const next = { ...prev };
        for (const item of allSettings) {
          if (item.value !== undefined) {
            next[item.key] = item.value;
          }
        }
        return next;
      });
    }
  }, [allSettings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const targetRestId = restaurantData?.id || restaurantId;
      if (targetRestId) {
        await settingsApi.updateRestaurant(targetRestId, {
          name: restForm.name.trim(),
          email: restForm.email.trim() || undefined,
          phone: restForm.phone.trim() || undefined,
          address: restForm.address.trim() || undefined,
          city: restForm.city.trim() || undefined,
          currency: restForm.currency.trim() || 'ETB',
          taxRate: parseFloat(restForm.taxRate) || 0,
          vatRate: parseFloat(restForm.vatRate) || 0,
          serviceCharge: parseFloat(restForm.serviceCharge) || 0,
        });
      }

      const bulkPayload = Object.entries({
        ...kvForm,
        'restaurant.name': restForm.name.trim(),
        'restaurant.email': restForm.email.trim(),
        'restaurant.phone': restForm.phone.trim(),
        'restaurant.address': restForm.address.trim(),
        'restaurant.currency': restForm.currency.trim() || 'ETB',
        'tax.rate': parseFloat(restForm.taxRate) || 0,
        'tax.vat': parseFloat(restForm.vatRate) || 0,
        'tax.serviceCharge': parseFloat(restForm.serviceCharge) || 0,
      }).map(([key, value]) => ({ key, value }));

      await settingsApi.setBulk(bulkPayload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      queryClient.invalidateQueries({ queryKey: ['restaurant-settings-profile'] });
      queryClient.invalidateQueries({ queryKey: ['public-restaurant-config'] });
      toast.success('Settings saved and applied!');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to save settings');
    },
  });

  const initializeMutation = useMutation({
    mutationFn: () => settingsApi.initialize(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success(res.message || 'Default settings initialized');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to initialize defaults');
    },
  });

  const resetAllMutation = useMutation({
    mutationFn: () => settingsApi.resetAll(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success(res.message || 'All settings reset to defaults');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to reset settings');
    },
  });

  const setKey = (key: string, value: any) => {
    setKvForm((prev) => ({ ...prev, [key]: value }));
  };

  const isLoading = loadingRestaurant || loadingSettings;

  const tabs: Array<{ id: SettingsTab; label: string; icon: any }> = [
    { id: 'restaurant', label: 'Restaurant & Tax', icon: Store },
    { id: 'orders', label: 'Orders & Receipts', icon: Receipt },
    { id: 'loyalty', label: 'Loyalty & Payments', icon: Award },
    { id: 'inventory', label: 'Inventory & Alerts', icon: Package },
  ];

  return (
    <div className="p-4 sm:p-6 bg-gray-50 dark:bg-[#07130e] text-gray-900 dark:text-gray-100 min-h-screen space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-emerald-600 dark:text-[#00e676]" />
            Restaurant & System Settings
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Configure taxes, VAT, service charge, receipts, loyalty rules, and inventory alerts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => initializeMutation.mutate()}
            disabled={initializeMutation.isPending}
            className="dark:border-[#143225] gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            Initialize Defaults
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (confirm('Reset all system preference keys to factory defaults?')) {
                resetAllMutation.mutate();
              }
            }}
            disabled={resetAllMutation.isPending}
            className="dark:border-[#143225] text-amber-700 dark:text-amber-400 gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || isLoading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5"
          >
            <Save className="w-4 h-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-[#091a13] p-1.5 rounded-xl border border-gray-200 dark:border-[#143225]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#0c2219]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-12 text-center text-gray-500">
          Loading configuration...
        </div>
      ) : (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-6 space-y-6">
          {activeTab === 'restaurant' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                  Restaurant Profile
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  Displayed on receipts, public menu ordering pages, and customer communications.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Restaurant Name
                    </label>
                    <Input
                      value={restForm.name}
                      onChange={(e) => setRestForm({ ...restForm, name: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Currency Code
                    </label>
                    <Input
                      value={restForm.currency}
                      onChange={(e) => setRestForm({ ...restForm, currency: e.target.value })}
                      placeholder="ETB"
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Contact Email
                    </label>
                    <Input
                      type="email"
                      value={restForm.email}
                      onChange={(e) => setRestForm({ ...restForm, email: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Contact Phone
                    </label>
                    <Input
                      value={restForm.phone}
                      onChange={(e) => setRestForm({ ...restForm, phone: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      City
                    </label>
                    <Input
                      value={restForm.city}
                      onChange={(e) => setRestForm({ ...restForm, city: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Street Address
                    </label>
                    <Input
                      value={restForm.address}
                      onChange={(e) => setRestForm({ ...restForm, address: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 dark:border-[#143225] pt-6">
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                  Tax, VAT & Service Charge Rates
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  Applied automatically across POS orders and online menu checkout.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Local Tax Rate (%)
                    </label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      value={restForm.taxRate}
                      onChange={(e) => setRestForm({ ...restForm, taxRate: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      VAT Rate (%)
                    </label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      value={restForm.vatRate}
                      onChange={(e) => setRestForm({ ...restForm, vatRate: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Dine-In Service Charge (%)
                    </label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      value={restForm.serviceCharge}
                      onChange={(e) => setRestForm({ ...restForm, serviceCharge: e.target.value })}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 mt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['tax.serviceChargeEnabled'])}
                    onChange={(e) => setKey('tax.serviceChargeEnabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Enable service charge on dine-in orders
                </label>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Order Number Prefix
                  </label>
                  <Input
                    value={kvForm['order.prefix'] ?? 'ORD'}
                    onChange={(e) => setKey('order.prefix', e.target.value)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Starting Order Number
                  </label>
                  <Input
                    type="number"
                    value={kvForm['order.startNumber'] ?? 1000}
                    onChange={(e) => setKey('order.startNumber', parseInt(e.target.value, 10) || 1000)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Kitchen Prep Target (mins)
                  </label>
                  <Input
                    type="number"
                    value={kvForm['order.timeout'] ?? 30}
                    onChange={(e) => setKey('order.timeout', parseInt(e.target.value, 10) || 30)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Receipt Header Message
                  </label>
                  <Input
                    value={kvForm['receipt.header'] ?? ''}
                    onChange={(e) => setKey('receipt.header', e.target.value)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Receipt Footer Message
                  </label>
                  <Input
                    value={kvForm['receipt.footer'] ?? ''}
                    onChange={(e) => setKey('receipt.footer', e.target.value)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['order.autoPrintReceipt'])}
                    onChange={(e) => setKey('order.autoPrintReceipt', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Prompt receipt printing immediately after checkout
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['order.autoPrintKitchen'])}
                    onChange={(e) => setKey('order.autoPrintKitchen', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Auto-route kitchen ticket notifications on confirmation
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['receipt.showTax'])}
                    onChange={(e) => setKey('receipt.showTax', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Show itemized Tax & VAT breakdown on receipts
                </label>
              </div>

              <div className="border-t border-gray-200 dark:border-[#143225] pt-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    Table Reservation Pre-Payment &amp; Grace Policy
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Online bookings always require this deposit upfront (credited to the dining bill; forfeited on No-Show). Guests must call the restaurant to change plans.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Required Table Deposit Amount (ETB)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      value={kvForm['reservation.depositAmount'] ?? 200}
                      onChange={(e) =>
                        setKey('reservation.depositAmount', Math.max(1, parseFloat(e.target.value) || 200))
                      }
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Grace Hold Period Before Call/No-Show (mins)
                    </label>
                    <Input
                      type="number"
                      min="5"
                      value={kvForm['reservation.graceMinutes'] ?? 15}
                      onChange={(e) =>
                        setKey('reservation.graceMinutes', Math.max(5, parseInt(e.target.value, 10) || 15))
                      }
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'loyalty' && (
            <div className="space-y-6">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(kvForm['loyalty.enabled'])}
                  onChange={(e) => setKey('loyalty.enabled', e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                Enable Customer Loyalty Rewards Program
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Points Earn Rate (% of order)
                  </label>
                  <Input
                    type="number"
                    value={kvForm['loyalty.pointsRatio'] ?? 10}
                    onChange={(e) => setKey('loyalty.pointsRatio', parseFloat(e.target.value) || 0)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    ETB Value per Loyalty Point
                  </label>
                  <Input
                    type="number"
                    step="0.1"
                    value={kvForm['loyalty.redemptionRatio'] ?? 0.5}
                    onChange={(e) => setKey('loyalty.redemptionRatio', parseFloat(e.target.value) || 0)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Min. Order for Points (ብር)
                  </label>
                  <Input
                    type="number"
                    value={kvForm['loyalty.minOrder'] ?? 100}
                    onChange={(e) => setKey('loyalty.minOrder', parseFloat(e.target.value) || 0)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 dark:border-[#143225] pt-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Digital Payment Channels
                </h3>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['payment.telebirr.enabled'])}
                    onChange={(e) => setKey('payment.telebirr.enabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Accept Telebirr Payments
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['payment.cbeBirr.enabled'])}
                    onChange={(e) => setKey('payment.cbeBirr.enabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Accept CBE Birr &amp; Bank Transfers
                </label>

                <div className="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white">
                        Automated Payment Gateway Webhooks (Chapa / Telebirr / CBE)
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Automatically verifies online pre-paid orders and dispatches them straight to Kitchen.
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        gatewayStatus?.sandboxMode !== false
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676]'
                      }`}
                    >
                      {gatewayStatus?.sandboxMode !== false ? 'Sandbox Test Mode' : 'Live Merchant Keys Active'}
                    </span>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(kvForm['payment.gatewayTestMode'] ?? true)}
                      onChange={(e) => setKey('payment.gatewayTestMode', e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                    Enable Built-in Gateway Sandbox Simulator (recommended until live Chapa/Telebirr keys are added)
                  </label>

                  <div className="text-[11px] font-mono text-gray-600 dark:text-gray-400 space-y-1 bg-white dark:bg-[#091a13] p-2.5 rounded-lg border border-gray-200 dark:border-[#143225]">
                    <div>Chapa Webhook: /api/payments/webhooks/chapa</div>
                    <div>Telebirr Webhook: /api/payments/webhooks/telebirr</div>
                    <div>CBE Webhook: /api/payments/webhooks/cbe</div>
                  </div>

                  {webhookLogs.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                        Recent Webhook Events ({webhookLogs.length})
                      </p>
                      <div className="max-h-40 overflow-y-auto space-y-1 text-[11px]">
                        {webhookLogs.map((w: any) => (
                          <div
                            key={w.id}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225]"
                          >
                            <span className="font-mono font-semibold text-gray-900 dark:text-white">
                              {w.provider} • {w.txRef || w.eventType}
                            </span>
                            <span
                              className={`font-bold ${
                                w.status === 'VERIFIED'
                                  ? 'text-emerald-600 dark:text-[#00e676]'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {w.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Default Low Stock Threshold
                  </label>
                  <Input
                    type="number"
                    value={kvForm['inventory.lowStockThreshold'] ?? 10}
                    onChange={(e) =>
                      setKey('inventory.lowStockThreshold', parseInt(e.target.value, 10) || 10)
                    }
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Expiry Warning Lead Time (days)
                  </label>
                  <Input
                    type="number"
                    value={kvForm['inventory.expiryAlertDays'] ?? 7}
                    onChange={(e) =>
                      setKey('inventory.expiryAlertDays', parseInt(e.target.value, 10) || 7)
                    }
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['inventory.autoDeduct'])}
                    onChange={(e) => setKey('inventory.autoDeduct', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Auto-deduct recipe ingredients when kitchen completes preparation
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['notifications.lowStock'])}
                    onChange={(e) => setKey('notifications.lowStock', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Enable low-stock warning notifications
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['notifications.reservation'])}
                    onChange={(e) => setKey('notifications.reservation', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Enable reservation arrival notifications
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(kvForm['notifications.email.enabled'])}
                    onChange={(e) => setKey('notifications.email.enabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  Send automated email alerts (requires SMTP configured)
                </label>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
